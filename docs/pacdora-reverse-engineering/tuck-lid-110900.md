# Tuck End Box Variations — Lid (Pacdora 110900)

The [21 December follow-up](gift-tuck-20261221.md) supersedes the implementation status below for fresh standard catalogue presets. The original data and earlier limitations are preserved for unmarked designs.

- **Source:** https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-lid-dieline-110900
- **App style id:** `tuck-lid` (built by `generateGiftTuck` in `resources/js/lib/dieline/styles/gift-tuck.ts`)
- **Default size:** 120.6 × 80.6 × 161.1 mm (manufacture dimensions)
- **Status:** overall extent + thickness reactivity **verified against Pacdora at 5 calipers**; per-crease outline and a DXF fixture **not yet captured** (see Gaps).

## How it was measured

Pacdora material set to **Custom corrugated board** (its custom-thickness field clamps to a 0.8–3 mm
range; 0.5 mm is the paperboard baseline). For each caliper the SVG was re-read ~4 s after the change
(the dieline redraws with a delay). Captured: overall cut-line bbox and the vertical (`x`) and
horizontal (`y`) fold-line positions.

| thickness (mm) | overall W × H (mm) | vertical creases X | notes |
|---|---|---|---|
| 0.5 (paperboard) | 417.9 × 316.25 | 16, 136.6, 217.2, 337.8 | default baseline |
| 0.8 | 417.4 × 316.2 | 16, 136.6, 217.2, 337.8 | corrugated min |
| 1.0 | 417.4 × 316.0 | 16, 136.6, 217.2, 337.8 | |
| 1.5 | 417.4 × 315.5 | 16, 136.6, 217.2, 337.8 | |
| 3.0 | 417.4 × 314.0 | 16, 136.6, 217.2, 337.8 | |

## Rule

- **Vertical wall creases do not move** with thickness (manufacture-dimension mode keeps L/W walls fixed).
- **Width** is a flat 417.4 mm on corrugated vs 417.9 mm on the 0.5 mm paperboard baseline — a
  material-type step of 0.5 mm, not a smooth caliper effect.
- **Overall height** shrinks as the fold-over top cover gets shorter: `H ≈ 317.0 − t` for t ≥ 0.8 mm,
  and 316.25 mm at the 0.5 mm baseline. Effectively ~1 mm shorter per mm of board above 0.8 mm.

## Implementation

`generateGiftTuck` now destructures `t` and defines `giftBoard = max(0, t − 0.8)`. For the **lid
variation only** the top cover `rise` is reduced by `giftBoard`, which keeps the 0.5–0.8 mm net
identical and shortens the sheet ~1 mm per mm of board above 0.8 mm. Generator vs Pacdora height:

| t | Pacdora | generator | Δ |
|---|---|---|---|
| 0.5 | 316.25 | 316.25 | 0.00 |
| 0.8 | 316.2 | 316.25 | +0.05 |
| 1.0 | 316.0 | 316.05 | +0.05 |
| 1.5 | 315.5 | 315.55 | +0.05 |
| 3.0 | 314.0 | 314.05 | +0.05 |

Regression test: `resources/js/lib/dieline/tuckLidPacdora.test.ts`.

## Gaps (not matched — per AGENTS.md, not marked as matched)

- **Width** stays 417.9 mm; the 0.5 mm corrugated step is not modelled (would need to shift the outer
  glue/flap edge without moving the fixed wall creases).
- **Per-crease outline** across the cover/foot was measured (creases shift ~0.6–1 mm/mm) but only the
  overall extent is reproduced, not every interior fold line.
- **No DXF fixture** downloaded yet; verification is from the on-screen SVG at 5 calipers.

## Sibling variations — still static

`tuck-roof-type` (110890), `tuck-bottom-buckles` (111070), `tuck-auto-lock-bottom` (111080) and
`tuck-tongue-inserts` (110810) are built by the same generator and **still ignore thickness**. Their
0.5 mm defaults match Pacdora exactly (roof 377.9 × 296.66, buckles 666.9 × 434.6, auto-lock
666.9 × 443.95, tongue-inserts 879.5 × 291.0), but their Pacdora thickness behaviour was **not
captured** this pass (the material selector repeatedly reverted to paperboard). Each needs its own
caliper sweep before a `giftBoard`-style term is added for it.
