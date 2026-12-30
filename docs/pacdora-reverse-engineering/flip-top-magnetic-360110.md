# Flip top magnetic gift box (360110)

Hassan, 2026-12-28. Starting revision `c3616b6727c6093abf5d57a7670e0b46d7a264b0`.
New product `flip-top-magnetic-gift-box-360110`, new style `rigid-flip-magnetic`. The slug has the model number because `flip-top-magnetic-gift-box` already stands for 361011 in the code.

- Source: [Pacdora 360110](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360110), signed in, read on 2026-12-28. No Details tab, no material list, only a thickness (0.5 to 4 mm). No overall arrows.
- Geometry reference: `flip_top_magnetic_gift_box_184×104×42_mm.ai`, exported by Hassan, sha256 `ab09bc73ffc5d4292400fe65a37ba3c0f6b6a59f44ecc81aab2972745eac0188`. Units mm, X right, Y down, each sheet from its own cut corner.
- Defaults: Manufacture 184 × 104 × 42 mm (the tray's boards), 2 mm greyboard, wrap paper. Bleed 3 mm on the papers, none on the boards.

## Measured at 2 mm

| Sheet | Size mm | Cut, crease and bleed against the .ai |
|---|---|---|
| Hard board paper of interior box | 268 × 188 | equal (0.05 mm) |
| Wrapping paper of interior box | 424.1 × 79.8 | equal |
| Back - Wrapping paper of interior box | 180.7 × 32.1 | equal |
| Hard board paper of cover box | 190 × 308 | equal |
| Inside - Wrapping paper of cover box | 186 × 293.558 | equal |
| Outside - Wrapping paper of cover box | 234.2 × 350.825 | equal |

Info panel: inner 180 × 100 × 40, outer 190.3 × 109.3 × 47.3. At 4 mm: inner 176 × 96 × 38, outer 192.3 × 113.3 × 51.3.

## Rules (t = board)

| What | Rule |
|---|---|
| Magnets | one in the tray's front wall, one in the flap, 15 mm across; none up to H 35 |
| Tray wrap: faces, rim | board + 0.7; t + 0.1 |
| Tray wrap: turn-in, back strip | 15 mm (20 from L 200), at most half the height |
| Tray wrap: under the floor | a third of the shorter side (whole mm), at most 20 |
| Notches between the turn-ins | step with t: read at 0.5, 1, 1.5, 2, 2.5, 3 and 4 mm |
| Back strip's length | L − 2.3 under 2 mm, else L − 3.3 |
| Cover board | L + 6 (at least L + 2t); flap H + 1, top and bottom W + 2t + 1, spine H + 2t + 1 |
| The flap's point | half the height (rounded up), at most H − 19 and half the top |
| Inside paper | 2t narrower than the cover; faces W + 1, H + 1, W + 1 + t; the point 2t shorter at the shoulder |
| Outside wrap | turn-in 20 + rim t + 0.1; the point's turn-ins start t/2 from the shoulders and lean by twice its slope |

## Board thickness

0.5, 1, 1.5, 2, 2.5, 3 and 4 mm read at the default size: every sheet's size, cut and crease length match (cut within 0.15 mm).

## Range check, 2026-12-28

53 sizes, all match (48 in 2 mm, 2 in 1 mm, 3 in 0.5 mm; Pacdora changes its own board on some boxes, ours keeps the board that was chosen). See [range-check.md](range-check.md).

## 3D

The tray stands still on the cover's bottom. The top turns up by 90° and its flap comes level with it, both evenly over the slider: the same as Pacdora's.

## Not verified

- Category gift was our choice.
- Between the seven boards read, the notches keep the shape of the step they are in.
- The straight part of the point's rule H − 19 was read at 2 mm only.
- Limits: Pacdora does not go below H 22. Ours are the app's general ones.

Check: `flipMagnetic360110.test.ts`, `flipMagnetic360110.range.test.ts`.
