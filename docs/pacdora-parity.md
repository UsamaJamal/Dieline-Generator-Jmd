# Dieline parity checklist

The inventory in [pacdora-audit-references.json](pacdora-audit-references.json) is sourced from the team's four reference lists. It is not a pass list. Use local product slug **and** Pacdora template ID, not matching titles; a local preset may share a reference ID with another product. Do not relabel a local-only test as Pacdora parity.

Use the [template-to-product map](pacdora-template-map.csv) for identity evidence and the [unmapped products list](pacdora-unmapped-products.csv) for local presets still lacking a confirmed reference. Mapping a link is not passing a geometry comparison.

For every new or modified box:

1. Record the local slug, commit, exact Pacdora URL/ID, units, size mode (inner/manufacture/outer), L/W/H, flap options, stock ID and actual board thickness. Record how each field was observed. If the reference editor does not expose a mode or stock, mark it unsupported or unverified rather than guessing.
2. Capture a paired reference when possible: default and alternate supported stock, plus different thicknesses on the same flute where allowed. For stock changes, include paperboard and kraft separately where offered. Always compare the **same** entered dimensions and mode. Save the licensed/authorized reference export or normalized measurements, with its source and date. A screenshot may support visual shape, but not sub-millimetre manufacturing parity.
3. Normalize both 2D exports to millimetres and a common origin/orientation. Compare cut, holes, slots, glue flap, parallel spine/crease gaps, outline, bleed, and net overall dimensions separately. Keep raw geometry precision; display labels may round to two mm decimals and must not be written back as geometry. Only use a documented tolerance for the export precision and curve sampling in that fixture.
4. Verify the editor actually updates board thickness and invalidates the 2D generation and 3D preview on a stock switch. Preserve the structural family. Do not apply a global fold/spine formula: in fixed manufacture mode a crease may be fixed; in fixed inside mode allow whatever the verified template requires. Rigid core and wrap are separate.
5. Compare 3D open, partially folded and shut from matched views. Check fold order, fit, tabs, overlap, materials and flap seams. Flute is visible only on exposed corrugated cuts, not joined or covered edges or on paperboard/kraft. Respect intentional open rims and cutouts.
6. Add regression tests with reference evidence and run the local test suite. Report each covered case as verified match, verified mismatch, local-only observation, or unverified with a reason. Do not auto-update expected values from the changed code.
7. Random-dimension check on every box (user rule 2026-12-29): besides the proportional range sweep, set non-proportional random length/width/height values one at a time and mixed (for example length up while height down), read Pacdora's overall dimension and drawing at each, and match locally. Derive the driving formula or tier thresholds from those readings (varying one side at a time) instead of assuming the proportional-line driver; a formula fitted only to proportional sizes can be wrong at random sizes (112100 glue: linear in length gave 614.17 overall at 200x93x200 against Pacdora 604.5). Pin each step/jump from both sides and record unmeasured thresholds as unverified. Root cause, confirmed twice on 2026-12-29: the parametric DXFs (sess-1338815756) scale every side together, so a flap formula fitted to them cannot tell which side drives the flap, and the driver gets assigned to the wrong dimension. The overall then matches at the default and at proportional sizes but not when one dimension changes alone. 188260 at 300x120x161 (same W/D as the 120x120x161 default): Pacdora 753.8 x 659.15, ours 734.8 x 636.15 — glue 16 -> 35, tuck tip 15 -> 25, dust 60 -> 73, all driven by length/perimeter, none by the width/depth the proportional fit had assigned. Audit list — flap specs still fitted only to proportional DXFs, drivers untrusted until a non-proportional sweep: 311030 dividerFolds, 360210 longSleeveDrawer, 112060 christmasHeart (glue already tiered on min(L,W), unverified), 112100 barbieFavor (glue tiered 2026-12-29, thresholds unverified), 188260 squareLidBase (drivers corrected 2026-12-29 from the 300x120x161 reading; second reading 400x120x200 t=0.35 Pacdora 963.8 x 737.15 against our 953.8 x 744.37 added glue tier 45 at perimeter 1040 and capped the dust L-excess growth at +13; third reading 200x120x342 t=0.35 Pacdora 537.8 x 1021.15 against our 537.8 x 1013.93 showed the dust +13 cap is already reached at L-W excess 80, so the dust slope steepened to the shallowest consistent 13/80, thresholds/slopes still unverified; DXF probes 2026-12-29 sess-713782424 at t=0.5 — 180x120x161 overall 494.5 x 658.75, 240x120x161 617.5 x 658.75, 120x240x161 494.5 x 875.75, 350x120x161 863.5 x 658.75 — corrected the drivers again: glue tiers follow L + W/2 not perimeter, dust = min(L/2, W/2 + 13); tier edges and between-points shape still unverified). Any other box whose flap values were read only at default + proportional sizes carries the same risk; check its spec comments before trusting a random-size overall.

## Reproduce an export comparison

Run `node scripts/compare-dieline-dxf.mjs reference.dxf generated.dxf 0.02` on an authorized pair. Both files need explicit DXF units, matching orientation, and the same single part. The script aligns the cut origin, samples curves and checks known CUT, FOLD and BLEED layers in both directions. A missing layer or unsupported entity is not silently treated as matching. A sampled geometric match does not verify 3D appearance, print registration, or tooling tolerances.

## Automation boundary

Keep template allowances and reusable regression tests in the repository, not in chat prompts. Run `npm test` and `npm run types` on pull requests. A portal login, a paywalled export, or a missing same-settings reference is an evidence blocker, not a test exemption or proof of a mismatch.

## Range sweep

A box is not matched on the strength of its default size and a few hold-out sizes. Before it is called done:

1. On Pacdora's own drawing read at least 20 sizes: smaller, standard and larger in each of length, width and height (each direction over at least a factor of two), plus sizes that are not round numbers and a few where two directions change together. Include the smallest sizes Pacdora draws: rules change there (a turn-in that stops shrinking, a slot count that steps, a flap capped by half the width).
2. For every piece read the cut's extent, the summed length of its cut lines and the summed length of its crease lines. Take each row's size from the drawing (its labels or its pieces), not from the fields: the fields can run ahead of the drawing, and Pacdora clamps some values and lowers the board on small sizes.
3. Compare with our generator. Where a size differs, read the cut's coordinates there and find the feature that moved; fit the rule Pacdora follows (a step, a floor, a rounding, a cap). Never a table of sizes and never interpolation.
4. Keep the readings in `resources/js/fixtures/dielines/sweeps/<name>-<model>.json`. `resources/js/lib/dieline/pacdoraSweeps.test.ts` checks every file there, one test a size (size within 0.02 mm, creases 0.1, cut 0.15).
5. A size that still differs is written in the fixture's `knownDifferences` and in the box's document as not matched; it is never put among the matching rows, and its expected numbers are never taken from our own output.

## Smallest sizes and stock limits

Read these before a box is called done, through `scripts/pacdora-extract` (`getProjectKnife` uses no export):

1. The smallest size our editor takes, in each direction alone and all together (20 x 20 x 20 for most boxes). Our sheet must equal Pacdora's there. A floor in a generator such as `Math.max(40, W)` silently draws another box: keep one only where Pacdora has it, and say so beside it.
2. The thickest board at each size (`ccalMap`). At the smallest size, a shallow one and the default, the same materials must be greyed as on Pacdora.
3. Boards between the usual ones (0.9, 2.2, 4.2 mm) and sizes with decimals (20.6 mm).
4. A size with the height over the length, and one with the length well over the width: Pacdora may change a size itself (`knifeSize` in the answer). Our size form must do the same (`pacdoraFormSize`).
5. Every Details value with its min and max (`openParams`) at those sizes too, not only at the default.

## Print edge, sheet labels and stock changes

Equal lengths, sheet and area do not show a part that is turned, mirrored or moved (204030's rounds, 184130's slots): lay the whole default on Pacdora's, both ways, in `wholeDefaults.test.ts`.

Cut and crease can be equal while the drawing still differs. For every box also read, at 8 sizes or more and on a paper and a flute:

1. The bleed: its box from the cut's corner, its length and its area. Draw it with `lib/dieline/printEdge.ts` from the cut round the printed board, not with `offset` (its corners are cut off from a mitre of 2, Pacdora's from 4).
2. The numbers written beside the sheet. They run from the glue flap's edge to the last wall and leave out a tab or hook standing past it (`editorWidth`, `editorLeft`).
3. The size numbers on the drawing at a low, a narrow and the default size: which wall each stands on, and that it stays inside it.
4. Each stock right after it is picked, and the material field after a size is typed: Pacdora may have changed the stock itself.

Keep the readings in `resources/js/fixtures/dielines/print-edges/<name>-<model>.json`; `pacdoraPrintEdges.test.ts` checks every file there.
