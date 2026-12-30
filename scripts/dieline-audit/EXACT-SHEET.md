# Pacdora references for the ten audit-25 models

Use Python 3.10+ with svgpathtools. From this directory, run the following for a measured default-flap stock in die-cut mode, in millimetres.

    python exact_sheet.py 188260 white-210g 315 122 165
    python check_exact_sheet.py

The first command reads the profile in audit25Sections.json, looks for an exact request in the local results directory, and writes a standalone SVG. It prints outer cut bounds excluding bleed. The second checks cached reference lengths and bounds against audit25Axes.json and writes results/custom-25/stock-coverage.csv. The original reference cache is local and ignored by Git. The coverage counts refer to API settings, not proof of a local generator match. Stock aliases sharing thickness and bleed use the same API input.

For an uncached combination of supported model, grade and dimensions, set PACDORA_APP_ID and PACDORA_APP_KEY in a private server environment and append --live to the first command. This permits one billable SVG request on a miss. No requests are sent without that flag. Use --output with a new filename to choose a destination. No production editor integration, 3D, custom flap or inside/outside mode is included.

[Model inputs](https://api.pacdora.com/docs/dieline/models) and [SVG geometry](https://api.pacdora.com/docs/dieline/geometry)

## Model 188260 example

For the measured paper grades up to 0.55 mm, flat width is 2L + W + glue − 0.5 − 2t. The local glue tier uses L + W/2. Its transition boundaries are inferred. Flat height uses 2H + 2W + tuck + dust − front deduction. The last three terms are model-specific and include rounding and limits from flapSpecs.ts and styles/square-lid-base.ts. At 315 × 122 × 165 and t = 0.27, glue = 35, tuck = 24.6, dust = 74 and front deduction = 0. The resulting sheet is 785.96 × 672.6 mm. These equations alone do not define holes, arcs or scores.
