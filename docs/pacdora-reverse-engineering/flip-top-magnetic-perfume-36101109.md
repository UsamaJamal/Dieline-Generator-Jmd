# Flip top magnetic perfume box, Pacdora 36101109

Read through Pacdora's editor on 2026-12-30 in Manufacture size: 128 sizes and boards (0.5 to 5 mm). Cut and crease of all
six sheets match within 0.06 mm. Fixture `knife-36101109.json`, test `knife-36101109.test.ts`; the rules are in
`styles/flipMagnetic36101109Rules.ts` and `styles/tallTrayWrap.ts`.

- Our stored depth is the inside height: Pacdora's Manufacture height less the board. Changing the board keeps the
  Manufacture height, so the stored depth moves (`withBoard`).
- Pacdora takes sizes its boards do not follow: they stop at a length and width of 50, a height of 25 and a width of 1.5
  times the length.
- Cover board: L + 6 wide; flap H + 0.5 + t, faces W + 1.5 + 2t, spine H + 1.5 + 2t.
- Outside: L + max(6, 2t) + 0.3, W + 2t + 1.3, H + 2t + 1.45. An earlier screen reading held the board at 2 mm below that;
  the knife data does not.
- A tall tray's wrap is a belt and a separate back wall on one sheet, instead of a cross.

Not settled:

- The height at which the cross becomes a belt. The generator uses over 100 mm and over a quarter of L + W, which divides
  every size read here and on 36101101. Closest crosses: 280 x 280 x 140, 261 x 282.7 x 127, 360.6 x 198.6 x 102. Closest
  belts: 200 x 200 x 110, 271.4 x 182.9 x 134.6, 317.3 x 116.7 x 135.
- The belt was read at 1 and 2 mm board only (1 mm on 36101101). On other boards its notches are not checked.
- The belt's end edges are 20 mm up to 149.5 high (36101101) and 25 from 150; the generator steps at 150.
- The magnets step from one to two between lengths 100 (one, read on 36101101) and 110.4 (just over 100 used), and to three between 153 and 161.8 (160 used).
- In 3D the back wall's artwork is shown upright, though it lies upside down on the sheet.
- The bleed was not compared.
