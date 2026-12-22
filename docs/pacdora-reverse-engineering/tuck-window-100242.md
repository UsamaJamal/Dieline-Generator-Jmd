# Tuck End Boxes with Window 100242 — board reactivity for the plain tuck family

Pacdora product: **Custom Dimensions Tuck End Boxes with Window**, id `100242`
(`/dielines-detail/custom-dimensions-tuck-end-boxes-with-window-dieline-100242`).
Measured in **manufacture** size mode with **Custom corrugated board** so the caliper can be swept
freely. Reference sheet: **100 × 60 × 140 mm** (L × W × D).

This box is the cleanest member of the plain **reverse-/straight-tuck** family — the group that our
generator (`styles/tuck.ts`, `tuckEndPanels`) drew **statically** before this change, i.e. the dieline
did not move when the board changed. On Pacdora it *does* move, so the family had to react.

## Measured sweep (on-screen dieline SVG, mm, 1:1)

Read straight off the inline SVG (`stroke="#2028b0"` cut bbox; `line stroke="#fa0000"` fold lines).
Pacdora's SVG lags the input by 2–4 s, so each caliper was read only after it settled, and the
2.5–3 mm reads were discarded because they kept returning the previous caliper's geometry.

| t (mm) | overall height | overall width | top crease y | side-wall/long-wall crease gap |
|-------:|---------------:|--------------:|-------------:|-------------------------------:|
| 0.5    | 537.5          | 497.9         | 140.1        | 0.5 |
| 0.8    | 537.2          | 497.4         | 139.8        | 0.8 |
| 1.0    | 537.0          | 497.4         | 139.6        | 1.0 |
| 1.5    | 536.5          | 497.4         | 139.1        | 1.5 |
| 2.0    | 536.0          | 497.4         | 138.6        | 1.0 |

Vertical crease X positions are fixed across all calipers: `16, 36, 116.6, 136.6, 257.2, 377.8`.

## Rule

- **Overall sheet height** drops **exactly 1 mm per mm of board**, from the 0.5 mm sheet:
  `height(t) = 537.5 − (t − 0.5)`. Every clean read (0.5–2.0 mm) sits on this line, and the earlier
  3 mm reference value (535.0 = 537.5 − 2.5) is on it too. This is a **linear** rule — unlike the
  *stepped* rule on Reverse Tuck 100010 (`pacdoraTuckBoard`, which gives only −1.5 mm at 3 mm), so the
  100010 rule must **not** be reused for this family.
- **Top crease** drops 1 mm/mm as well (`140.6 − t`), consistent with the height shrink.
- **Last side wall** is **0.5 mm narrower** for any board above 0.5 mm (`497.9 → 497.4`, then flat).
  Its dust flap keeps the full width, so this does **not** change the overall sheet width.
- **Side-wall / long-wall crease gap** follows Pacdora's `raise` (= `t` up to 1.5 mm, then
  `max(1, t − 1)`), i.e. it steps back down above 1.5 mm.

## What is implemented (`styles/tuck.ts`)

A `plainBoard = max(0, t − 0.5)` offset now applies on the **plain** (no-`flapSizes`) reverse/straight
tuck path and shrinks the body height `D` by that amount — reproducing the measured −1 mm/mm overall
height rule. **Flap shapes are untouched**; only the height moves, so 0.5 mm board (and paper calipers
below it) keep today's geometry exactly.

Excluded (they own their own board rule, or have none): auto-lock bottom (`bottom: 'auto-lock'`),
macaron, hang-tab, party-favor, arc-overlap, buttonhole-face-cream, cosmetics-jar, and any box that
already supplies `flapSizes`/measured flaps.

Regression test: `resources/js/lib/dieline/tuckBoardReactivity.test.ts`.

## Not replicated (residuals — not yet matched, do not mark as matched)

- **Last-wall 0.5 mm trim** and the **side-wall crease-gap `raise`** are measured but not applied, to
  keep the change minimal and the flap shapes stable. The overall width therefore does not move the
  0.5 mm Pacdora shows, and the internal side-wall crease stays level with the long walls.
- **Absolute outline** still differs from Pacdora (a pre-existing flap-size gap shared across the
  family). What is matched here is the board **reactivity** (the height delta), not the absolute sheet.
- Only **100242** was swept this run. The other plain-tuck products (Hanging Window 100025, Snap Lock
  Bottom 102010, Straight Tuck 102600, Tuck End 102610) now react through the same shared path but were
  **not individually swept** — Pacdora's generator failed to load for several of them this session.
  They must be swept before being marked matched. **Auto Lock Bottom 105014** uses the separate
  auto-lock path and is still static; it needs its own board rule.
