> **RESOLVED 2026-12-20** — the blocker below is addressed. The plain reverse/straight tuck path now
> follows the board (linear −1 mm/mm, measured on Window 100242): see
> [tuck-window-100242.md](tuck-window-100242.md), `styles/tuck.ts` (`plainBoard`) and
> `resources/js/lib/dieline/tuckBoardReactivity.test.ts`. Still open: only 100242 was swept on Pacdora;
> 100025/102010/102600/102610 react through the same path but are not individually verified; Auto Lock
> Bottom 105014 (auto-lock path) is still static and needs its own rule. The findings below are kept for
> history.

# Tuck family thickness reactivity — findings and blocker

Scope: Window Box 100242, Hanging Window 100025, Snap Lock Bottom 102010, Auto Lock Bottom 105014,
Straight Tuck 102600, Back-Open Tuck End 102610. Generators `generateReverseTuck` /
`generateStraightTuck` in `resources/js/lib/dieline/styles/tuck.ts`.

## Measured on Pacdora (these boxes DO react to the board)

Window Box 100242 (100×60×140), overall cut and top/bottom creases:
| t | cut W×H | horizontal creases |
|---|---|---|
| 0.5 | 497.9×537.5 | 20 / 140.1 / 140.6 / 441.2 |
| 1.5 (E-flute) | 497.4×536.5 | 20 / 139.1 / 140.6 / 440.2 |
| 3.0 (B-flute) | 497.4×535.0 | 20 / 137.6 / 139.6 / 438.7 |

Straight Tuck 102600 (100×60×140):
| t | cut W×H | horizontal creases |
|---|---|---|
| 0.5 | 375.5×309.25 | 15 / 74.25 / 74.75 / 233.75 / 234.25 / 294.25 |
| 3.0 (B-flute) | 375.0×307.0 | 15 / 72 / 74 / 230 / 232 / 292 |

So Pacdora shrinks the walls/flaps by roughly the caliper, the same pattern `pacdoraTuckBoard`
already encodes for reverse tuck 100010. The remaining four boxes were not swept but are the same
two generators and will follow the same rule.

## Why our generator does not react here (the blocker)

In `tuckEndPanels` the thickness rule is gated:
- `base` is null unless `params.flapSizes` (or `cosmeticsJar`/measured) is set.
- `follows` additionally requires `mode === 'reverse'`.

Consequences in the default editor state (no flapSizes):
1. Reverse-tuck boxes (100242, 100025, 102010, 105014) stay STATIC — `base` is null, so `follows`
   is false and no board delta is applied.
2. Straight-tuck boxes (102600, 102610) stay STATIC even WITH flapSizes, because `follows` requires
   `mode === 'reverse'`.

Making these react by default means either un-gating `base`/`follows` from `flapSizes`, or applying
a caliper delta to the plain (unshaped) path's `D`/`W2`. Both change the default geometry of every
tuck box, which the passing snapshot tests in `styles.test.ts` / `styles-extra.test.ts` pin — so it
would create new failures and is a shared-architecture change, not a safe edit confined to tuck.ts.

## Recommendation (for the parent / a focused follow-up)

Add a default-reactivity path that keeps the current unshaped flap SHAPES but subtracts the measured
caliper delta from the wall/flap SIZES (overall height and the crease ladder), so saved designs and
snapshots that fix shapes are unaffected while the sheet follows the board. This likely needs a
coordinated change across `tuck.ts` and the snapshot fixtures, agreed at the parent level. The
measurements above are the reference for 100242 and 102600; the other four need the same sweep.

No code was changed for this item (no safe in-file change was available); no DXF fixtures were saved.
