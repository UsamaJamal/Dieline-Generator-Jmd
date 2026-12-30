# Jewelry gift box (36018004)

Hassan, 2026-12-28. Starting revision `c3616b6727c6093abf5d57a7670e0b46d7a264b0`.
New product `jewelry-gift-box`, new style `rigid-jewelry-gift`: a tray for the bottom, the same tray for the top, and an interior frame of two L-shaped pieces, 10 mm of which shows between them.

- Source: [Pacdora 36018004](https://www.pacdora.com/dielines-detail/jewelry-gift-box-dieline-36018004), signed in, read on 2026-12-28. No Details tab, no material list, only a thickness (0.5 to 4 mm). No overall arrows.
- Geometry reference: `jewelry_gift_box_370×120×45_mm.ai`, exported by Hassan, sha256 `19a0e7b0d316b41a6fe1a32576ceaf00ecd6ee1624fe7a90f9da112016154a04`. Units mm, X right, Y down, each sheet from its own cut corner.
- Defaults: Manufacture 370 × 120 × 45 mm (one tray's boards, outside), 2 mm greyboard, wrap paper. Bleed 3 mm on the papers, none on the boards.

## Measured at 2 mm

Eight sheets. Cut and crease lines equal the .ai within 0.05 mm, both ways. The bleed is up to 0.15 mm off at the trays' corners and up to 0.72 mm beside the notches of the frame's wraps.

Info panel: inner 361.4 × 111.4 × 96, outer 370.3 × 120.3 × 100.3. At 4 mm: inner 353.4 × 103.4 × 92, outer the same.

## Rules (t = board)

| What | Rule |
|---|---|
| Tray wrap: rim, turn-in | t + 0.5; 15 mm up to L 100, else 20, at most half the height |
| Ears, and the end flaps of the frame's left wrap | 20 mm (30 from H 120), at most half the height |
| Tray wrap at other boards | rounds, corner insets and reliefs step with t: read at 0.5, 1, 1.5, 2, 2.5, 3 and 4 mm |
| Tray board's corner bridges | 2t, at most 4 |
| Frame boards | L − 2t − 1.1 and W − 2t − 1.1, 2 (H − t) + 10 high; they interlock by halves, above 110 mm by quarters |
| Frame wraps' turn-in | 30 mm (20 up to H 35), at most half the inside width less 1 |

## Board thickness

0.5, 1, 1.5, 2, 2.5, 3 and 4 mm read at the default size: every sheet's size, cut and crease length match. Thicknesses between these use the nearest rule.

## Range check, 2026-12-28

63 sizes, all match (26 in 2 mm, 37 in 1 mm, because Pacdora changes its own board on small boxes; ours keeps the board that was chosen). See [range-check.md](range-check.md).

## 3D

The top lifts straight off, the frame stays in the bottom: the same as Pacdora's slider.

## Not verified

- Category gift was our choice.
- Limits: Pacdora does not go below H 30 and W 50. Ours are the app's general ones.

Check: `jewelryGift36018004.test.ts`, `jewelryGift36018004.range.test.ts`.
