# Flip Top Gift Box — Pacdora 15001103

- Local style: `flip-top-gift` (`generateFlipTopGift` / `flipTopGiftSizes` in `resources/js/lib/dieline/styles/mailer.ts`)
- Pacdora reference: https://www.pacdora.com/dielines-detail/flip-top-gift-box-dieline-15001103
- Units mm, size mode **Manufacture dimensions**, L × W × H = 304 × 304 × 101, default stock E-flute 1.5 mm
- Fixture (DXF downloaded from Pacdora at the default stock, 2026-12-20):
  `resources/js/fixtures/dielines/flip-top-gift-15001103-304x304x101-e-flute-1.5mm-reference.dxf`
- Materials offered: Corrugated Board from N-flute to AB-flute plus "Custom corrugated board" (0.8–7 mm); heavier walls (AC… AAA) are greyed out, and so are the White Paperboard weights. Kraft and Art Paper were not opened.

## Problem

The generator followed the board with continuous rules (rim `10t/3`, front wall `D − t`, gaps `2t` capped at 5). Pacdora steps them, so only the 1.5 mm sheet matched.

## Measured thickness behaviour

Custom corrugated board, read from the on-screen SVG (mm from the cut outline's top left). Upright creases: front wall, base/back, back/lid, lid/front flap. Level creases (upper half): inner wall, rim, side wall/base, back corner flap, front corner flap, lid.

| t | sheet W × H | upright creases | level creases, upper half | rim |
|---|---|---|---|---|
| 0.8 | 910.8 × 710 | 100, 404, 505, 809.8 | 102, 203, 203.8, 204, 205.5 (one crease, no rim) | 0 |
| 1.0 | 911 × 717 | 100, 404, 505, 810 | 102.5, 105.5, 206.5, 207.5, 208, 209.5 | 3 |
| 1.2 | 911.2 × 718 | 100, 404, 505, 810.2 | 102.5, 106, 207, 208.2, 209, 210.5 | 3.5 |
| 1.4 | 910.9 × 719 | 99.5, 403.5, 504.5, 809.9 | 102.5, 106.5, 207.5, 208.9, 209.5, 211.5 | 4 |
| 1.5 | 911 × 721 | 99.5, 403.5, 504.5, 810 | 102.5, 107.5, 208.5, 210, 211, 213.5 | 5 |
| 1.8 | 910.8 × 722 | 99, 403, 504, 809.8 | 103, 108, 209, 210.8, 211.5, 214 | 5 |
| 2.0 | 911 × 722 | 99, 403, 504, 810 | 103, 108, 209, 211, 212, 214 | 5 |
| 2.2 | 911.2 × 725 | 99, 403, 504, 810.2 | 103, 109.5, 210.5, 212.7, 214, 217 | 6.5 |
| 2.5 | 911 × 730 | 98.5, 402.5, 503.5, 810 | 103, 112, 213, 215.5, 217, 222 | 9 |
| 3.0 | 911 × 730 | 98, 402, 503, 810 | 103, 112, 213, 216, 217.5, 222 | 9 |
| 4.0 | 911 × 736 | 97, 401, 502, 810 | 103, 115, 216, 220, 222, 228 | 12 |
| 5.0 | 911 × 742 | 96, 400, 501, 810 | 103, 118, 219, 224, 226.5, 234 | 15 |

Fixed: base 304 × 304, back wall 101, side walls 101, lid front flap 101.

Moves with t:

- front wall `D − t rounded to 0.5` (1.2 → 1.0, 1.4 → 1.5, 2.2 → 2.0);
- lid length `W + t` (already so locally);
- double-wall rim: the same stepped table as Flip Covers 151070 (3, 3.5, 4, 5, 5, 5, 6.5, 9, 9, 12, 15 from 1 mm); the lid is inset by the rim on each side and the lock slots are as deep as the rim (3 mm: slot 158.5,213 → 219.5,222 with 4.5 mm round ends);
- inner side wall with tabs `D + 1.5` up to 1.5 mm, `D + 2` from 1.8 mm;
- back corner flap crease `t` from the side wall's, front corner flap crease `1.5t rounded to 0.5`;
- gap beside the corner flaps and the inner wall's setback: 3 mm / 1.5 mm at 1.5 mm board, 4 mm / 2 mm at 3 mm (coded as the `e` rule seen on 151070: t up to 1.5, then 1.5, then t − 1 capped at 3).

## Fix

In `flipTopGiftSizes`, for `flip-top-gift` from 1 mm board up: rim from `flipCoverRim`, front wall, corner flap creases, gap, setback, inner wall length and the front flap's side creases follow the rules above (sizes the user set by hand are kept). `square-mailer` and `flip-top-insert`, which share the function, are untouched, as is everything below 1 mm. The 1.5 mm sheet is unchanged.

## Status (per docs/pacdora-parity.md)

- **Verified match**: sheet size and all crease positions (4 upright, 12 level) at the 11 calipers from 1 to 5 mm; at 3 mm also 27 cut outline points and the four slots. Tests: `flipTopGiftPacdora.test.ts` ("follows the board thickness as Pacdora 15001103 does").
- **Verified mismatch (not fixed)**:
  - 0.8 mm: Pacdora drops the rim to a single crease (sheet 910.8 × 710, lid inset 2.5); locally the sheet is 911 × 714.9 with a 2.67 mm rim.
  - 3 mm: the gap ends beside the corner flaps are 2 mm circles on Pacdora, 3 × 2 mm ovals locally, so the front and back wall creases start 1 mm earlier than Pacdora's; the front flap's corner chamfer is 3 mm (4 locally) and its ears 86 mm (87 locally); lock tabs taper 3.5 mm (1.5 locally) from a 61 mm base (60 locally). Fixing these needs `rollEndPanels`, which the other mailers share.
- **Unverified**: cut outline at calipers other than 1.5 and 3 mm; the gap rule at calipers other than 1.5 and 3 mm; 6–7 mm board; other box sizes.
