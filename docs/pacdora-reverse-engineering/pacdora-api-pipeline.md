# Pacdora dieline API pipeline (reverse-engineered)

Reverse-engineered 2026-12-29 on box **188260** (`square-box-with-lid`) using a
logged-in session. This documents how to pull **exact Pacdora geometry for any
dimensions / material headlessly** — the basis for the bulk extractor at
[`scripts/pacdora-extract/`](../../scripts/pacdora-extract/).

> No credentials, cookies, or private project `?id=` values are recorded here. All
> calls run against the operator's own authorised account via their session cookie
> (passed at runtime, never stored). Nothing bypasses auth, captchas, or payment.

## TL;DR pipeline

```
GET  /api/v2/models/details?nameKey=<slug>   → model.id (internal), num, defaults, science, demoProjectDataUrl
POST /api/v2/projects {model_id, project_type:4, type:"dieline", project_name, operationId:<uuid>, operationRetry:false}
                                             → project {id, length,width,height, thickness, science_id, size_type, layer, supportSciences, bleedline, inless, outless ...}
PUT  /api/v2/projects {id, project_id:id, length,width,height, thickness, science_id, size_type, bleed, inless, layer{...}}
                                             → sets dims / material; geometry recomputes server-side for export
POST /api/v2/box/export/dxf {id}             → { id: taskId, count }
GET  /api/v2/box/export/task/record          → { running:[], finished:[{ id, status, file_path, type, size, ... }] }   (poll until status===2)
GET  https:<file_path>                       → the DXF bytes   (file_path is a //cdn.pacdora.com/export/dxf/temp/<uuid>.dxf URL)
```

Export format is in the path: `/api/v2/box/export/dxf` (also `ai`, `pdf`, `svg` expected).

## Endpoint details

### 1. Model lookup
- `GET /api/v2/models/details?nameKey=<slug>` — `<slug>` is the detail-page slug,
  e.g. `square-box-with-lid-dieline-188260`. Returns:
  - `id` — the model's **internal id** (e.g. 188260 → 2723). **This is what `createProject` needs**, not `num`.
  - `num` — the public template number (e.g. 188260) = the trailing number in the slug.
  - `length` / `width` / `height` — default dims.
  - `science` — `{id, name}` of the default material grade (188260 → 103 "350g white paperboard(0.5mm)").
  - `demoProjectDataUrl` — see below.
- `GET /api/v2/models?dielineNameKey=<nameKey>&...` — list/search, but matches the
  **exact nameKey only**, NOT free text and NOT by `num`. (So a box cannot be found
  by its number here; you need the slug.)

### 2. demoProject (baked default geometry — partial coverage)
- `https://cloud.pacdora.com/demoProject/<num>.json` — for models that have one,
  returns `{ totalX, totalY, scene }` = overall sheet size + full default geometry,
  **public, no auth**. Large (150010 ≈ 4.9 MB).
- **Not all models have one** (188260 → 404). Newer/parametric boxes compute geometry
  client-side instead, so don't rely on this for coverage — use the export pipeline.

### 3. Project create
- `POST /api/v2/projects` body: `{ model_id, project_type: 4, type: "dieline", project_name, operationId: <uuid>, operationRetry: false }`.
  - `model_id` = the model's **internal id** from step 1 (NOT `num`).
  - Response `data` is the new working project: `id`, default `length/width/height`,
    `thickness`, `science_id`, `size_type`, `inless`, `outless`, `bleedline`, `layer`,
    and **`supportSciences`** — the array of science ids this model allows.

### 4. Project update (set dims / material / size mode)
- `PUT /api/v2/projects` — send the create-response object with overrides. Key fields:
  - `id` and `project_id` — the project id.
  - `length` / `width` / `height` — target dims (mm, fractional allowed).
  - `thickness` — board caliper.
  - `science_id` — material grade (see supportSciences; default from create).
  - `size_type` — `"dm"` = **Manufacture dimensions**. (Inside/Outside values TBD.)
  - `bleed` (= create's `bleedline`), `inless`, and the full `layer` object
    (`layer.traditional` carries `science_id`, `thickness`, `inless`, `outless`,
    `bleedline`, `design_list`, …).
- Geometry is recomputed **server-side** for export from this project state. (The live
  editor's on-screen SVG is a *separate* client-side render driven by real keystrokes;
  a raw API PUT updates the server project for export but does **not** change the open
  editor's DOM. The two are decoupled.)

### 5. Export + download
- `POST /api/v2/box/export/dxf` body `{ id: <projectId> }` → `{ id: taskId, count }`.
- `GET /api/v2/box/export/task/record` → `{ running:[], finished:[...] }`. Poll until the
  entry with `id === taskId` has `status === 2`; take its `file_path`
  (`//cdn.pacdora.com/export/dxf/temp/<uuid>.dxf`).
- `GET https:<file_path>` → DXF text.
- Quota: `GET /api/v2/box/export/task/count` → `{ limit: 9999, count: <used> }`.

## DXF structure

Layers: **`cuts`**, **`folds`**, **`bleeds`**. The header carries placeholder extents
(±1e20) — ignore by magnitude. Entities are LINE / ARC / SPLINE directly (block defs
exist but main geometry is not INSERT-duplicated for 188260). Overall trim = `cuts`
outline; `bleeds` extends a few mm beyond. The `cuts`-layer vertex bbox includes SPLINE
**control points** (rounded corners), so it runs slightly larger than the editor's
displayed overall — fine as a QC proxy, but the DXF is the source of truth.

## Materials (science_id)

- `supportSciences` (create response) lists the allowed science ids per model
  (188260 → `[8, 7, 37, 3, 5, 6, 11, 14, 4]`; default grade used by the editor = 103).
- The dieline-detail material dropdown (White Paperboard / Kraft / Art Paper /
  Corrugated Board + grades) is rendered from page state, **not a dedicated API**.
  To map science_id → grade name/caliper, select a grade in the UI and read the
  `science_id` + `science_name` off the resulting `PUT /api/v2/projects` body. (A full
  id→grade table is a TODO; the extractor works on default material without it.)

## DOM-read fallback (universal, any box)

On a `dielines-detail` page the dieline renders as inline SVG in **mm (1:1)**:
cut `#2028b0`, crease `#fa0000` (as `<line>`), bleed `#46ba00`. Dims + thickness are
in the left-panel `<input>`s. Inputs are framework-controlled — setting `.value` + JS
events does **not** apply; only real keystrokes (or the PUT API) change state. Use this
when a box has no usable export path; otherwise the export pipeline is faster.

## Validation (188260)

`createProject → PUT → export → download`, fresh project:

| Dims (mm)     | cut overall (mm)   |
|---------------|--------------------|
| 120×120×161   | 404.5 × 695.75     |
| 200×120×161   | 567.5 × 718.75     |
| 120×120×250   | 404.5 × 873.75     |

The 120×120×161 result matches the repo's hand-captured reference fixture
`square-lid-188260-120x120x161-white-350g-0.5mm-reference.dxf` exactly.
