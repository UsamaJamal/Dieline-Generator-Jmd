# Custom dimensions box with lid luxury box (360011)

Hassan, 2026-12-28. Starting revision `c3616b6727c6093abf5d57a7670e0b46d7a264b0`.
New product `custom-dimensions-box-with-lid-luxury-box`, new style `rigid-lined-lid`: a tray, and a lid as deep as the tray that shuts over it. Each has a board, a wrap that lines the walls down to the floor, and a paper on the floor.

- Source: [Pacdora 360011](https://www.pacdora.com/dielines-detail/custom-dimensions-box-with-lid-luxury-box-dieline-360011), signed in, read on 2026-12-28. No Details tab, no material list, only a thickness (0.5 to 4 mm). No overall arrows.
- Geometry reference: `box_with_lid_luxury_box_184.3×104.3×42.15_mm.ai`, exported by Hassan, sha256 `79153483d105c2803e341541292985a3f5d79b130f1643d29f56d178e978eca1`. Units mm, X right, Y down, each sheet from its own cut corner.
- Defaults: Manufacture 184.3 × 104.3 × 42.15 mm (the bottom box's boards, outside), 2 mm greyboard, wrap paper. Bleed 3 mm on the papers, none on the boards.

## Measured at 2 mm

Six sheets. Cut and crease lines equal the .ai within 0.05 mm, both ways. The bleed is up to 0.15 mm off at the wraps' corners.

Info panel: inner 180 × 100 × 40, outer 190.9 × 110.9 × 44.6. At 4 mm: inner 176 × 96 × 38, outer 194.9 × 114.9 × 46.6.

## Rules (t = board)

| What | Rule |
|---|---|
| Lid board | L + 2t + 2.3, W + 2t + 2.3, H + t |
| Wrap walls | board wall + 0.3 (lid + 0.5), rounded down to 0.1 mm |
| Lining, rim to glued edge | board wall − t, to the nearest 0.5 mm; then a 7 mm glued edge |
| Rim | t + 0.5 |
| Corner ears | 15 mm (read up to H 149), 20 from H 150; at most half of H, whole mm. The lid's are the same |
| Floor papers | board − 2t − 3 |
| Board's corner bridges, rounds and reliefs at other boards | as on the jewelry gift box (36018004); from 3 mm board the turn-in is set in 1 mm |

The bottom board's front crease is drawn twice on Pacdora: the range check adds it (`rangeCheck.ts`), our drawing has it once.

## Board thickness

1, 1.5, 2, 2.5, 3 and 4 mm read at (or near) the default size, 0.5 mm at nine other sizes: every sheet's size, cut and crease length match. Thicknesses between these use the nearest rule.

## Range check, 2026-12-28

39 sizes, all match (29 in 2 mm, 1 in 1 mm, 9 in 0.5 mm, because Pacdora changes its own board on some sizes; ours keeps the board that was chosen). See [range-check.md](range-check.md).

## 3D

The lid lifts straight off, as on Pacdora's slider. Pacdora then also moves the lid aside and back, and ends with it half shut; ours stays above the box.

## Not verified

- Category gift was our choice.
- Limits: Pacdora does not go below H 22 in 2 mm board. Ours are the app's general ones.

Check: `boxWithLid360011.test.ts`, `boxWithLid360011.range.test.ts`.
