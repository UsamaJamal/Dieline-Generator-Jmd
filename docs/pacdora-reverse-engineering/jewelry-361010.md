# Flip top jewelry box (361010)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `flip-top-jewelry-box`, new style `rigid-jewelry` (shares its sheets with `rigid-magnetic-gift`, whose own output is unchanged). There was no local geometry before.

- Source: [Pacdora 361010](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-361010), signed in, Info panel read on 2026-12-23. Pacdora has no Details tab and no material list for it, only a thickness (0.5 to 4 mm).
- Geometry reference: `flip_top_jewelry_box_184×104×42_mm.ai`, exported by Hassan, sha256 `d22bba9b0fe5a04275d1619f5d583eab8084474757ca05bd241d72f0d042602e`. Units mm, X right, Y down, each sheet from its own cut corner.
- Defaults: Manufacture 184 × 104 × 42 mm, 2 mm greyboard, wrap paper. Bleed 3 mm on the papers, none on the boards.

## Measured at 2 mm

| Sheet | Size mm | Cut and crease against the .ai |
|---|---|---|
| Hard board paper of interior box | 268 × 188 | equal (0.05 mm) |
| Wrapping paper of interior box | 314.1 × 242.6 | equal, but for a 0.15 mm crease stub at one corner |
| Hard board paper of cover box | 190 × 311 | equal |
| Outside - Wrapping paper of cover box | 254.6 × 375.6 | equal |
| Inside - Wrapping paper of cover box | 174.6 × 176.3 | equal |

Bleed is equal, but for 0.15 mm at the tray wrap's corner reliefs.

## Board thickness

| Board mm | Inner, Pacdora and local | Outer, Pacdora | Outer, local | Local cover board |
|---|---|---|---|---|
| 1 | 182 × 102 × 41 | 190.3 × 107.8 × 45.8 | 190 × 107.5 × 45.5 | 190 × 304 |
| 2 (as opened) | 180 × 100 × 40 | 190 × 109.5 × 47.5 | 190 × 109.5 × 47.5 | 190 × 311 |
| 2.2 | 179.6 × 99.6 × 39.8 | 190.3 × 110.2 × 48.2 | 190 × 109.9 × 47.9 | 190 × 312.4 |
| 3 | 178 × 98 × 39 | 190.3 × 111.8 × 49.8 | 190 × 111.5 × 49.5 | 190 × 318 |
| 4 | 176 × 96 × 38 | 190.3 × 113.8 × 51.8 | 190 × 113.5 × 51.5 | 190 × 325 |

Pacdora adds 0.3 mm to the outer size as soon as the thickness is touched, also back at 2 mm. The cover keeps its length at every board, on Pacdora too.

## Not verified

- Only the 2 mm sheets were compared line by line. The bridges (3 mm under 2 mm board), marks and corner rounds at other thicknesses follow the recorded sheets of 36101102, made the same way.
- The front turn-in is 28.5 mm in the .ai, down to the lower edge of the magnets' seats; that rule, and the marks' place on the flap, are guesses at other heights.
- 3D folding was not compared with Pacdora.

Check: `jewelry361010.test.ts`, reference `reference/jewelry-361010.json`.

## Range check, 2026-12-28

29 of 40 sizes match: up to 69.5 mm high. From 73 mm high Pacdora covers the tray with two sheets of paper; here it stays one, so those boxes are **not matched**. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.

## Magnets by length, 2026-12-31

Read off Pacdora's drawing at 104 mm width, 42 mm height, 2 mm board: one magnet at L 60 and 100, two at 101, 110, 156 and 159, three at 160 and 400. Until then two were drawn from 60 to 100 mm and three at 156 to 159. Marks on the cover's flap: 50 of 106 mm at L 100; 27.5 and 76.5 of 107 at L 101 (to about 0.5 mm, off the screen). Not read: other boards, and between 100 and 101 mm.
