# Tuck End Box Variations — Roof-type (Pacdora 110890)

The [21 December follow-up](gift-tuck-20261221.md) supersedes the implementation status below for fresh standard catalogue presets. The original data and earlier limitations are preserved for unmarked designs.

- **Source:** https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-roof-type-dieline-110890
- **App style id:** `tuck-roof-type` (`generateGiftTuck` in `resources/js/lib/dieline/styles/gift-tuck.ts`)
- **Default size:** 120.6 × 60.6 × 160.6 mm
- **Status:** overall extent + thickness reactivity **verified against Pacdora at 7 calipers (0.00 mm error)**; per-crease outline and a DXF fixture not yet captured.

## Measured (Custom corrugated board)

| thickness (mm) | overall W × H (mm) | horizontal creases Y |
|---|---|---|
| 0.5 (paperboard) | 377.9 × 296.66 | 30.3, 89.76, 250.36 |
| 0.8 | 377.4 × 297.26 | 30.3, 90.36, 250.96 |
| 1.2 | 377.4 × 298.06 | 30.3, 91.16, 251.76 |
| 1.5 | 377.4 × 298.66 | 30.3, 91.76, 252.36 |
| 2.0 | 377.4 × 299.66 | 30.3, 92.76, 253.36 |
| 2.5 | 377.4 × 300.66 | 30.3, 93.76, 254.36 |
| 3.0 | 377.4 × 301.66 | 30.3, 94.76, 255.36 |

## Rule

- **Opposite of the Lid:** the two slanted roof panels get **taller** with the board, so the overall
  sheet **height grows ~2 mm per mm** of board. Linear across the whole range: **H = 295.66 + 2·t**.
- The **body depth is constant** (crease 2 → crease 3 stays 160.6 mm = D at every caliper) and the
  **top crease (30.3) is fixed**; the growth is entirely in the roof panel between the top crease and
  the first fold.
- **Width** is a flat 377.4 mm on corrugated vs 377.9 mm on the 0.5 mm paperboard baseline (a 0.5 mm
  material-type step, not a smooth caliper effect) — not modelled.

## Implementation

`roofGrow = 2·max(0, t − 0.5)` is added to the roof-variation `rise` (gated `roofVariation`). Zero at
the 0.5 mm default keeps the current net; height then tracks Pacdora exactly:

| t | Pacdora | generator |
|---|---|---|
| 0.5 | 296.66 | 296.66 |
| 0.8 | 297.26 | 297.26 |
| 1.2 | 298.06 | 298.06 |
| 1.5 | 298.66 | 298.66 |
| 2.0 | 299.66 | 299.66 |
| 2.5 | 300.66 | 300.66 |
| 3.0 | 301.66 | 301.66 |

Regression test: `resources/js/lib/dieline/tuckRoofPacdora.test.ts`.

## Gaps (not marked matched)

- Width stays 377.9 mm; the 0.5 mm corrugated step is not modelled.
- Per-crease interior outline reproduced only at the overall-extent level.
- No DXF fixture downloaded; verified from on-screen SVG at 7 calipers.
