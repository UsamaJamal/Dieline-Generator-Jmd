# Custom dimensions tuck end boxes front open (105110)

Hassan, 2026-12-29. Starting revision `c3616b6`.
New product `custom-dimensions-tuck-end-boxes-front-open`, new style `front-open`. There was no local geometry before.

- Source: [Pacdora 105110](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-front-open-dieline-105110), signed in, Info panel, canvas labels and drawn lengths read on 2026-12-29.
- Geometry reference: `tuck_end_boxes_front_open_120.6×80.6×161.1_mm.ai`, exported by Hassan, sha256 `aede1623d89795ecf13118b6aac8b32df719ed0bb969cc29a464ef0263db4f7c`. Units mm, X right, Y down.
- Defaults: Manufacture 120.6 × 80.6 × 161.1 mm, 350 g white, 0.5 mm. No Details panel, as on Pacdora.

At the default the local cuts lie within 0.04 mm, the creases within 0.01 mm and the bleed within 0.2 mm of the .ai, both ways.

Pacdora draws no overall size on this box, so neither do we.

## Rules

`t` is the board, `lift` how far the back's crease lies over the other walls' tops. All in `styles/front-open.ts`.

| What | Rule |
|---|---|
| Front's low corner | `max(min(100, H), H − 1.5 W)` high |
| Top | one flat plane: falls by `(H − lift − low) / (L + W)` per mm along every wall. At 100 mm high and below it rises by `lift` instead |
| Lift | t up to 2 mm board, then `t / 2 + 0.5`, at least 2 |
| Lid | parallelogram; its sides lean by `asin(s² / (1 + s²))` off square, s being the fall |
| Tuck | depth by the length of the lid (`tuckStep`); side gap 1.5 t; its right side leans by the slant and the lid's lean together |
| Lock cuts | 6, 8 or 11 mm by the length, as on 10001001; 3 mm under 30 mm |
| Dust flaps | sizes of 10001001, sheared by the lid's lean |
| Glue flap | by length + width in whole mm (`glueStep`); lower end 15°, upper end 15° more than the slant |
| Bottom | the auto lock of 116730; the 45° crease starts 4 mm out under 30 mm wide |
| Bleed | 3 mm in paper, 5 mm in flute, round the glue flap too |

## Materials

White 210 to 400 g, kraft 190 to 350 g (120 g is greyed), art and the custom ones. Flutes grow with the length as on 114070: none up to 40 mm (and no 400 g white), N and F up to 60, to B up to 160, to BE up to 210, above that to A.
How long the box is for its width limits them too: A was open at 2.5 times the width but not at 2.7, C and BE at 5.7 times but not at 10. The step for C and BE is taken to be at 6 times, a guess.

## 3D order on Pacdora

The walls wrap round, the auto lock bottom shuts, then the dust flaps, last the lid with its tuck. The local 3D follows it.

## Range check, 2026-12-29

59 sizes in 350 g white: creases match at all of them, sheet and cut at 50. Every board from 0.2 to 5 mm was read, C, BE and A flute at 300 × 150 × 300 mm. See [range-check.md](range-check.md).

## Not matched exactly

- On tall boxes with a steep top (from about 26° up) the tuck stands further out on Pacdora: 0.05 to 0.2 mm at nine sizes, 0.5 mm at 120.6 × 120 × 280.
- In C, BE and A flute the sheet is up to 0.25 mm and the whole cut up to 2.1 mm (of 3670) off.

## Not checked

Sizes in inches, Pacdora's Inner and Outer size modes, custom thicknesses inside a flute's range. Pacdora caps the width at the length; here a wider box may be typed.

Check: `frontOpen105110.test.ts`, `frontOpen105110.range.test.ts`, reference `reference/front-open-105110.json`.
