# Board thickness limits — match Pacdora

**To:** the developer (or AI assistant) working on the dieline generator
**Subject:** Restrict board thickness per material exactly as Pacdora does

## Problem

Our editor lets the user type any board thickness (values up to 100 mm are accepted). Pacdora restricts
thickness by material. A wrong thickness changes every crease offset, flap and outside size, so the
whole die comes out wrong. Please apply the rules below to every existing box style and to every box
style added from now on. The rules are global: they depend on the material and on which flutes a box
takes, never on one particular box.

All values were read directly on Pacdora (logged-in account) on 2026-12-18 and verified on five
dielines: 100010, 310140, 200010, 150010 and 311050. All values are in millimetres.

## Rule 1 — Each flute has a fixed range (the same on every box)

When the user picks a flute, set the thickness to its default value. The user may then change it, but
only inside the flute's range.

| Flute | Min | Max | Default when picked |
|-------|-----|-----|---------------------|
| N     | 0.8 | 1   | 1   |
| F     | 1   | 1.2 | 1.2 |
| E     | 1.1 | 2   | 1.5 |
| B     | 2.5 | 3   | 3   |
| C     | 3.5 | 4   | 4   |
| BE    | 4   | 5   | 4   |
| A     | 4.5 | 5   | 5   |
| BB    | 5.5 | 6   | 6   |
| BC    | 6   | 7   | 7   |
| AB    | 7   | 8   | 8   |
| AC    | 8   | 9   | 9   |
| AA    | 9   | 9   | 9   |

## Rule 2 — Custom materials

| Material                 | Min | Max |
|--------------------------|-----|-----|
| Custom white paperboard  | 0.2 | 0.8 |
| Custom kraft paperboard  | 0.2 | 0.8 |
| Custom art paper         | 0.2 | 0.5 |
| Custom corrugated board  | 0.8 | the box's maximum (Rule 4) |

When the user switches to custom corrugated board and the current thickness is below 0.8, Pacdora
starts it at 1.5 mm.

## Rule 3 — Fixed stock is locked

Fixed weights have exactly one thickness, and the thickness input is disabled (read-only):

- White paperboard: 210g = 0.27, 250g = 0.35, 300g = 0.42, 350g = 0.5, 400g = 0.55
- Kraft paperboard: 120g = 0.14, 190g = 0.26, 250g = 0.33, 350g = 0.46
- Art paper: 200g = 0.2, 350g = 0.32

## Rule 4 — Each box has a maximum thickness, worked out from the flutes it takes

Every box style allows a list of flutes; the others are shown greyed out. The box's maximum is:

- the **max** of the thickest flute the box allows,
- **unless** that value reaches the **min** of the next (not allowed) flute; then it is the **min** of the
  thickest allowed flute.

| Box allows flutes up to | Box maximum |
|-------------------------|-------------|
| N only                  | 0.8 |
| F                       | 1   |
| E                       | 2   |
| B                       | 3   |
| BE                      | 4   |
| A                       | 5   |

Every flute's own max is also capped at the box maximum. For example, on a box that takes flutes up
to BE, the BE-flute range is 4–4. Custom corrugated board on that box is 0.8–4.

Observed on Pacdora: 100010 (up to B) → custom corrugated 0.8–3; 310140 (up to BE) → 0.8–4, BE 4–4;
150010 (up to A) → 0.8–5; 311050 (N and F) → F 1–1; 200010 (up to AA) → 0.8–9.

## Where this lives in our code

- `resources/js/lib/three/boxStock.ts`: `FLUTE_RANGE`, `PAPER_RANGE`, `CUSTOM_FLUTE_MIN`,
  `boxMaxThickness(params)`. The flutes a box allows are its `STOCK` entry.
- `resources/js/lib/three/materials.ts`: `thicknessRange(params, material)` and `clampThickness(...)`.
- `resources/js/components/editor/BoxSettings.tsx`: the Thickness field uses the range as min/max,
  clamps the typed value and is disabled for fixed stock.
- `database/migrations/2026_12_18_190000_flute_thickness_like_pacdora.php`: flute defaults N 1,
  F 1.2, BE 4 (previously 0.8, 0.9, 4.5).

## For every new box style

1. Add its `STOCK` entry in `boxStock.ts` with the flutes Pacdora allows at its reference size (read
   from the material dropdown on the box's Pacdora page). The thickness limits then follow
   automatically from the rules above.
2. Do not hard-code thickness limits per box.

## Known gap

On Pacdora, which flutes a box allows also depends on the box's size. For example, setting 100010 to
400 mm long made Pacdora switch the material by itself. Our `STOCK` list is fixed per box style, read at
the reference size.
