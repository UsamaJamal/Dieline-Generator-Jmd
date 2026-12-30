# Custom dimensions tuck end box variations heart-shaped (110081)

Hassan, 2026-12-29. Starting revision `c3616b6`.
New product `custom-dimensions-tuck-end-box-variations-heart-shaped`, new style `heart-lock`. There was no local geometry before.

- Source: [Pacdora 110081](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-heart-shaped-dieline-110081), signed in, Info panel, canvas labels and drawn lengths read on 2026-12-29.
- Geometry reference: `tuck_end_box_variations_heart-shaped_230×10×310_mm.ai`, exported by Hassan, sha256 `50fafee61c2c613a738b8bef1976b0bad5ef7b7413dcf79b66915860f8628ffe`. Units mm, X right, Y down.
- Defaults: Manufacture 230 × 10 × 310 mm, 350 g white, 0.5 mm. No Details panel, as on Pacdora.

At the default the local cuts lie within 0.07 mm, the creases within 0.01 mm and the bleed within 0.2 mm of the .ai, both ways.

Pacdora draws the overall size (488 mm below, 469.25 mm on the right) and so do we. Length and width lie a third down the back, height at two thirds across it.

Typed widths start at 10.6 mm on Pacdora although the box opens at 10. Here 10 mm may be typed; every other box keeps its 20 mm minimum (`smallestSide`).

## Rules

`t` is the board. All in `styles/heart-lock.ts`.

| What | Rule |
|---|---|
| Lid | straight part `H / 6`, whole mm; round part `H / 4` to 0.5 mm, at most `L / 2` |
| Heart | least of 60, a third of the lid, and `L / 4 − 2.5`, whole mm, at least 5 |
| Strip between the halves | `L / 10`, at most 10 mm |
| Slot in the lid | heart + 5t long, strip + 4t wide |
| Heart below the head | half of what the lid leaves over, plus the rounds at its ends |
| Slot above the top's crease | the same half, + 2t from a 62.5 mm lid up |
| Top | `W + t` |
| Last side wall | 0.5 mm narrower in paper, 1 mm in flute; glue flap 1 mm less again |
| Front and sides shorter than the back | `t` at each end, at most half the dust flap's distance from the crease |
| Dust flaps | `(W + tuck) / 2`, whole mm, at least 13 |
| Bleed | 3 mm in paper, 5 mm in flute |

The heart, lid and slot steps are fitted to the sizes below.

## Materials

White 210 to 400 g, kraft 190 to 350 g (120 g is greyed), art and the custom ones. Flutes grow with the length as on 114070: none up to 40 mm (and no 400 g white), N and F up to 60, to B up to 160, to BE up to 210, above that to A. The width limits them too: C and BE were open at 40 but not at 30 mm wide, A at 100 but not at 90 (read at 230 mm long). The steps between those readings, and whether the width counts at shorter lengths, are guesses. BE and A calipers are taken over from 150022.

## 3D order on Pacdora

The front wraps round, the last side shuts on the glue flap, bottom dust flaps, bottom, top dust flaps, both halves of the heart turn out, then the top with its lid. The local 3D follows it.
**One difference on purpose:** Pacdora stops with the lid still standing off the front. Here it shuts and the halves spread over the slot, as the real box locks.

## Range check, 2026-12-29

44 sizes in 350 g white: sheet, creases, heart and slot match at all of them. The cut length is 0.4 to 0.7 mm short of about 2200 mm everywhere, small roundings at the notches. Eight boards were read at 230 × 10.6 × 310 mm, E and B flute also at 20 and 60 mm wide, C at 60. See [range-check.md](range-check.md).

## Not matched exactly

- In B and C flute the whole cut is up to 4.4 mm off (of 2300 to 3000 mm) while sheet, creases, heart and slot are exact. The difference must be in the outline of the dust flaps.
- The dust flaps' corner rounds and heel from 30 mm width up are worked out from the cut length, not read line by line.

## Not checked

Sizes in inches, Pacdora's Inner and Outer size modes, custom thicknesses inside a flute's range.

Check: `heartLock110081.test.ts`, `heartLock110081.range.test.ts`, reference `reference/heart-lock-110081.json`.
