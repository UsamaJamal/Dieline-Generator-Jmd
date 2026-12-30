# Square Box 188260

Run inside this project with Node 22+, Google Chrome and the root npm dependencies installed. Double-click Square Box.command on macOS or run the following here.

    npm ci
    npm start -- --login --resume

The standalone collector opens its own Chrome profile in ~/.dieline-audit-chrome. Sign in there once if prompted. Leave the drawing alone during capture. No browser extension, SDK key or export credit is required. Run npm start -- --resume for subsequent background runs. Use node compare.mjs to rebuild reports from results/188260/capture.json. Omitting --resume starts a fresh capture and replaces previous readings.

Edit sizes and extra in 188260.json in millimetres. Only the Square Box single-sheet layout is configured. The collector reads available grades, uses the current thickness after selection and records the actual thickness, panel bounds, cut, bleed and crease data. It stops after repeated failures. Review errors in capture.json and retry with --resume.

The HTML, CSV, Excel and JSON reports in results/188260 compare overall size only. Chrome labels come from separate signed-in checks, Browser SVG from the collector. Pending rows use local calculations at the thickness observed at 300 × 120 × 161. Disabled materials are listed in the HTML. A matching bounding box does not establish path or production accuracy.

## Optional official API

API Check.command prompts privately and performs free checks only. Use fresh Dieline credentials. For the CLI set PACDORA_APP_ID and PACDORA_APP_KEY in a private environment outside the repository. Run node api.mjs --plan offline, then node api.mjs for a free model and balance check. Only after choosing a budget run node api.mjs sizes 1 or node api.mjs svgs 1. The number is the maximum additional credits for that invocation. Each operation has its own cache under results/188260/api. Preserve it for retries. Never commit it.

The API takes thickness, not a named grade. Equal inputs share one record. The plan uses observed thicknesses and 3 mm paper or 5 mm corrugated bleed. Check applied dimensions before using any result. Raw API files are independent of the browser comparison report.
