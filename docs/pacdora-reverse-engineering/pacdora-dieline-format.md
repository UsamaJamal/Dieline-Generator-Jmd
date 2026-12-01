# Pacdora Dieline Export — Reverse-Engineering Notes

How Pacdora (`pacdora.com`) represents and "exports" a dieline, captured from the
public editor for the **0201 regular slotted carton** (model `200010`).

> Key finding: Pacdora does **not** ship a static SVG from the server. The server
> returns a **geometry JSON** (draw-command lists per panel, with cut/fold tagging
> and a flat→3D fold animation), and the browser renders that JSON to SVG/canvas
> and to a Three.js 3D model. The downloadable SVG/PDF is generated from the same
> JSON. Reproducing the JSON schema is therefore the whole game.

## 1. How the editor loads a dieline

Opening `/.../dielines-detail/<slug>-<modeNo>` fires these calls:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v2/models/details?nameKey=<slug>` | model metadata |
| `GET /api/v2/dieline/structure?modeNo=<n>` | variant/family config (which panels exist, structure options) |
| `GET /api/v2/modes/category/cal?cate_id=<c>&width=&height=&length=` | **parametric recompute**: dimensions in, geometry out |
| `GET /api/v2/project/knife?id=<modelId>&bleed=5&export_type=model` | **the full dieline geometry** (the payload below) |

Change a dimension or a parameter in the UI → it re-hits `modes/category/cal` /
`project/knife` and re-renders. So the dieline is fully parametric, not a fixed file.

## 2. The `project/knife` payload

Top-level `data` carries dimensions, the material (`science`), and `layer`
(one entry per paper layer; the default is `traditional`).

### 2.1 Dimension model (mm)

```
size      { L, W, H, D }   inner dimensions (+ board thickness D)
outSize   { L, W, H }      outer dimensions
knifeSize { L, W, H }      die-knife dimensions
getKnifeSizeAdd / getOutSizeAdd   per-axis derivation: how knife/outer is
                                  computed from inner via id/ed/of offsets
```

For 0201: inner `430×210×270`, knife `434×214×278`, outer `436×216×282`,
board thickness `D=3` (B-flute), bleed `5`.

### 2.2 `layer.traditional` — the geometry

```
faces[]     each panel of the flat blank
cuts[]      the merged outer CUT contour (what the knife physically cuts)
folds[]     every crease line, pre-split as simple segments
bleeds[]    the bleed outline
holes[]     cut-outs (hand holes, windows) — null/empty here
thickness   board thickness (mm)
bleedline   bleed width (mm)
totalX, totalY   overall flat size (SVG canvas)
transform   base 3D placement { position, rotate, renderY }
animation   the flat→3D folding choreography (see 2.5)
sizeArrowData / outsideArrowData   dimension annotations (L/W/H/G/F ... arrows)
```

### 2.3 A face

```json
{
  "name": "H", "w": 434, "h": 278, "x": 45, "y": 108,
  "dlist": [ ...draw commands... ],
  "holes": null
}
```

- `name` — panel code. Base panels `F` front, `H` back, `FR`/`FL` right/left,
  `HL` glue flap. Suffix `T`/`B` = top/bottom flap of that panel
  (`FRT`,`FRB`,`HT`,`HB`,`FT`,`FB`,`FLT`,`FLB`).
- `x,y,w,h` — bounding box in the flat layout.
- `dlist` — the panel outline as an ordered command list (see 2.4).

### 2.4 `dlist` draw commands (the core primitive)

Each entry is one segment. `mtd` is the SVG-like opcode:

| mtd | meaning | fields |
| --- | --- | --- |
| `M` | moveto | `x, y` |
| `L` | lineto | `x, y` |
| `A` | arc-to (rounded corner) | `x, y, rx, ry, ang, arc, dir` → SVG `A rx ry ang arc dir x y` |
| `Z` | close path | — |

**Cut vs fold is a per-segment flag, not a separate list:**

- A segment with **`"foldline": "<name>"`** is a **crease / fold** (scored, not cut).
- A segment **without** `foldline` (and not an entry/exit `M`/`Z`) is a **cut**.
- `"isWithoutBleed": true` marks edges that sit on the trim line with no bleed
  (e.g. the slanted glue-flap edges).

`foldline` names encode the two panels the crease joins: `H_FR` = fold between
panel `H` and panel `FR`; `FR_FRT` = fold between `FR` and its top flap. This is
exactly the adjacency graph you need to fold the blank in 3D.

### 2.5 Fold animation (flat → 3D)

`animation.animations` is an array of **steps**; each step is a list of hinges to
rotate simultaneously:

```json
[{ "name": "H_FR", "action": "rotate", "rotate": -90, "vector": { "x": 0, "y": 274, "z": 0 } }]
```

- `name` — the foldline (hinge) to rotate about, matching a `folds[].name`.
- `rotate` — angle in degrees (≈ ±90 for a box; the ±0.2 jitter avoids coplanar
  z-fighting).
- `vector` — the hinge axis/offset used to position the rotation.

Playing the steps in order folds the flat panels into the assembled box — this is
what drives the Three.js preview. Panels are grouped as `top` / `bottom` for
open/close animations.

### 2.6 Editable parameters

`openParams` lists the sliders the UI exposes, each with `min`/`max`:

| code | meaning |
| --- | --- |
| `G`  | glue-flap length |
| `GT` | glue-flap corner angle |
| `F`  | main closure flap length |
| `F1` | side closure flap length |
| `R`  | corner chamfer radius |
| `OF` | layer fold-line offset (high/low for corrugated) |
| `BL` | bleed |

Editing any of these re-runs the parametric model → new `dlist`s.

## 3. How the JSON becomes SVG (what the client renders)

In the live DOM the dieline `<svg>` (pixel = mm) contains:

- **Cut contour** — one `<path class="svg-cutting">` built from `cuts[]`.
- **Fold lines** — one `<line>` per `folds[]` entry (12 lines for a 0201).
- **Panel fills** — one white-filled `<path>` per face (for click/upload targets).

So the mapping is mechanical:

```
cuts[]   -> <path class="cut">   (solid, cut color)
folds[]  -> <line class="fold">  (dashed, crease color)
bleeds[] -> <path class="bleed"> (dashed)
faces[]  -> <path fill=#fff>     (artwork target per panel)
```

`knife-to-svg.mjs` in this folder implements exactly that and reproduces the
editor's dieline. `sample-0201-reconstructed.svg` is its output for model 200010.

## 4. Applying this to Dieline-Generator-Jmd

The project already does flat dieline + Three.js 3D. Pacdora's model is a clean
target to mirror:

1. **One internal geometry model, many outputs.** Keep a JSON like `knife` as the
   single source of truth; derive the 2D SVG, the PDF, and the 3D mesh from it.
2. **Tag every segment as cut or fold** (Pacdora's `foldline`). This one flag is
   what separates a real dieline from a drawing — it feeds both the print export
   (cut vs crease layers) and the 3D fold.
3. **Name creases by the panels they join** (`A_B`). That adjacency graph gives
   you the fold animation almost for free.
4. **Store the fold choreography as ordered rotation steps** about named hinges —
   directly usable with Three.js `rotation` on grouped panel meshes.
5. **Keep inner/knife/outer/bleed as separate derived sizes** so print (knife +
   bleed) and modeling (inner) stay consistent.

## Files

- `knife-to-svg.mjs` — converts a `project/knife` payload to a dieline SVG.
- `sample-0201-reconstructed.svg` — output for the 0201 carton (model 200010).

_Captured 2026-12-01 from the public Pacdora editor for interoperability study._
