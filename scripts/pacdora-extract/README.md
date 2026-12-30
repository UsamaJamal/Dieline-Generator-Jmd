# Pacdora bulk dieline extractor

Fetches **exact Pacdora DXFs** at any dimensions / material, headlessly, by driving
the Pacdora JSON API the same way the pacdora.com web app does. No manual browsing,
no screenshots — built to scale to the full ~2100-box catalogue.

Validated 2026-12-29 against box **188260** (square-box-with-lid): the DXF this tool
fetches at the default 120×120×161 is byte-for-geometry identical to the repo's
hand-captured reference fixture (cut outline 404.5 × 695.75 mm).

## How it works

Per `(box, dims, material)` it runs the reverse-engineered pipeline
(see [`docs/pacdora-reverse-engineering/pacdora-api-pipeline.md`](../../docs/pacdora-reverse-engineering/pacdora-api-pipeline.md)):

```
GET  /api/v2/models/details?nameKey=<slug>      → model.id, num, defaults, science
POST /api/v2/projects {model_id,...}            → projectId, defaults, supportSciences
PUT  /api/v2/projects {id, length,width,height, thickness, science_id, size_type}
POST /api/v2/box/export/dxf {id}                → taskId
GET  /api/v2/box/export/task/record             → finished[].file_path (poll)
GET  https:<file_path>                          → the DXF
```

The DXF is the authoritative geometry (what the parity fixtures compare against).
The tool also records an approximate overall W×H from the `cuts` layer as a QC column
(note: includes spline control points, so it runs a little larger than the editor's
displayed overall — use the DXF itself, not this column, as the source of truth).

## Auth — your own Pacdora session, never committed

All calls use **your** logged-in Pacdora cookie, read from `PACDORA_COOKIE` at runtime.
It is a credential: it is never written to the repo, logged, or printed.

1. Log in to pacdora.com in your browser.
2. Open DevTools → Network → click any `pacdora.com/api/v2/...` request → copy the
   full `Cookie` request header.
3. In your shell (this session only):
   ```bash
   export PACDORA_COOKIE='<paste the cookie header>'
   ```

Be a good citizen with your own account: keep it to one run at a time, leave the
default throttle on. The tool never bypasses auth, captchas, or payment, and it
only reads/exports from your authorised account.

## Usage

```bash
export PACDORA_COOKIE='...'
# dry run (offline, just prints the plan — no cookie needed):
node scripts/pacdora-extract/extract.mjs scripts/pacdora-extract/targets.example.json --dry

# real run:
node scripts/pacdora-extract/extract.mjs scripts/pacdora-extract/targets.example.json --out pacdora-dxf-out
```

Flags: `--out DIR` (output dir), `--delay MS` (throttle between exports, default 900),
`--dry` (print plan, no network). Re-running skips DXFs that already exist (resume).

### Limits without an export

`getProjectKnife(projectId)` in `pacdora-api.mjs` returns the drawing the editor shows after `updateProject`, and uses no
export: `ccalMap.traditional` is the thickest board at that size (thicker flutes are greyed in the material list),
`openParams` every Details field with its value, min and max, and `size` / `knifeSize` / `outSize` the three sizes.
Check that `knifeSize` is the size you set: a quick second call can still return the previous drawing.

### targets.json

```json
{
  "out": "pacdora-dxf-out",
  "targets": [
    {
      "nameKey": "square-box-with-lid-dieline-188260",
      "slug": "square-lid",
      "sizeType": "dm",
      "dims": [[120,120,161],[200,120,161],[120,120,250]],
      "materials": [{ "scienceId": 103, "thickness": 0.5, "label": "white-350g-0.5" }]
    }
  ]
}
```

- `nameKey` — the Pacdora detail-page slug (`.../dielines-detail/<nameKey>`).
- `dims` — list of `[L, W, H]` in mm (fractional allowed).
- `sizeType` — `dm` = Manufacture dimensions (default). (Inside/Outside: TBD, confirm the value.)
- `materials` — optional. Omit to use the box's default grade (one DXF per dims).
  `scienceId` values come from each box's `supportSciences` (in the create response);
  resolve ids → grade names via the api-pipeline doc. For custom thickness, set
  `thickness` to the caliper you want.

## Output

- `<slug>-<num>-<L>x<W>x<H>_<material>.dxf` for every combination.
- `results.csv` — slug, num, dims, science_id, overall W×H (cut layer), file path, errors.

## Files

- `extract.mjs` — CLI / orchestration.
- `pacdora-api.mjs` — the API client (one function per endpoint).
- `dxf-bbox.mjs` — layer-aware DXF bounding-box parser.
- `targets.example.json` — sample input.
