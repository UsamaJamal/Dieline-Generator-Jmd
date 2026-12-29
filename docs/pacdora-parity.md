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
7. Random-dimension check on every box (user rule 2026-12-29): besides the proportional range sweep, set non-proportional random length/width/height values one at a time and mixed (for example length up while height down), read Pacdora's overall dimension and drawing at each, and match locally. Derive the driving formula or tier thresholds from those readings (varying one side at a time) instead of assuming the proportional-line driver; a formula fitted only to proportional sizes can be wrong at random sizes (112100 glue: linear in length gave 614.17 overall at 200x93x200 against Pacdora 604.5). Pin each step/jump from both sides and record unmeasured thresholds as unverified.

## Reproduce an export comparison

Run `node scripts/compare-dieline-dxf.mjs reference.dxf generated.dxf 0.02` on an authorized pair. Both files need explicit DXF units, matching orientation, and the same single part. The script aligns the cut origin, samples curves and checks known CUT, FOLD and BLEED layers in both directions. A missing layer or unsupported entity is not silently treated as matching. A sampled geometric match does not verify 3D appearance, print registration, or tooling tolerances.

## Automation boundary

Keep template allowances and reusable regression tests in the repository, not in chat prompts. Run `npm test` and `npm run types` on pull requests. A portal login, a paywalled export, or a missing same-settings reference is an evidence blocker, not a test exemption or proof of a mismatch.
