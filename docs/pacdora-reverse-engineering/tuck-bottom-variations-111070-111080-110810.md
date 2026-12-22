# Tuck End Box Variations — Bottom Buckles / Auto-lock / Tongue-inserts

The [21 December follow-up](gift-tuck-20261221.md) supersedes the implementation status below for fresh standard catalogue presets. The original data and earlier limitations are preserved for unmarked designs.

Covers three sibling variations built by `generateGiftTuck`. Measured on Pacdora with the
Custom-corrugated / E-flute custom-thickness path. The generator's 0.5 mm defaults already match
Pacdora's defaults for all three (buckles 666.9×434.6, auto-lock 666.9×443.95, tongue 879.5×291.0).

## Bottom Buckles (111070) — 200.6 × 120.6 × 250.3 — **extent-invariant, verified**

| thickness (mm) | overall W × H (mm) |
|---|---|
| 0.5 (paperboard) | 666.9 × 434.6 |
| 0.8 | 666.4 × 434.6 |
| 1.0 | 666.4 × 434.6 |
| 2.0 | 666.4 × 434.6 |
| 3.0 | 666.4 × 434.6 |

The overall extent does **not** change with the board (only the 0.5 mm paperboard→corrugated width
step). The static generator output is therefore already correct for the extent; **no code change**.
Regression test: `resources/js/lib/dieline/tuckBottomBucklesPacdora.test.ts` (asserts invariance).
Interior buckle-lock clearance was not separately measured.

## Auto-lock Bottom (111080) — 200.6 × 120.6 × 250.3 — **inferred invariant, not measured**

Default 666.9 × 443.95. This is the direct sibling of Bottom Buckles — the body walls, top tuck and
overall footprint are structurally identical; only the bottom closure differs (auto-lock tabs vs
buckle locks). Strong expectation of the same extent-invariance.

**Blocker:** on this specific page render the material selector's corrugated fly-out would not accept
a selection via automation (~20 attempts across element-ref clicks, coordinate clicks and dispatched
event sequences were all dropped; the fly-out closes on cursor travel and the canvas appears to
intercept clicks over it). So the custom-thickness field never enabled and no caliper could be swept.
Left **static, no code change**; needs a clean manual re-sweep to confirm before any term is added.
**Not marked matched.**

## Tongue-inserts (110810) — 302 × 102 × 153.5 — **measured, grows; not implemented (re-anchoring risk)**

Defaults to **E-flute 1.5 mm** on Pacdora (not paperboard), with a custom-thickness field limited to
1.1–2 mm. Clean readings:

| thickness (mm) | overall W × H (mm) |
|---|---|
| 1.1 | 878.7 × 290.5 |
| 1.5 | 879.5 × 291.0 |
| 2.0 | 880.5 × 291.0 |

So **W ≈ 876.5 + 2·t** (grows ~2 mm/mm) and height grows ~0.56 mm/mm; the body depth and creases
(50, 51, 203.5) stay fixed. Important subtlety: because this box's reference was captured at Pacdora's
E-flute **1.5 mm** default, the generator's current output (879.5 × 291) equals **Pacdora at t = 1.5**,
not at t = 0.5. Implementing the slope correctly means re-anchoring at t = 1.5 (`W += 2·(t − 1.5)`),
which would change the generator's 0.5 mm output — a regression risk for anything that assumes the
current default — and only the narrow 1.1–2 mm range could be measured here. Left unchanged pending a
full-range sweep (via Custom corrugated board, 0.8–3 mm) and a decision on the anchor. **Not marked
matched.**
