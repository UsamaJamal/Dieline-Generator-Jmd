# Custom dimensions tuck end box variations tear open (114090)

Hassan, 2026-12-28. Starting revision `135fb2d`.
New product `tuck-end-box-variations-tear-open`, new style `tear-open`. There was no local geometry before.

- Source: [Pacdora 114090](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-tear-open-dieline-114090), signed in, Info panel, canvas labels and drawn lengths read on 2026-12-28.
- Geometry reference: `tuck_end_box_variations_tear_open_150.6×100.6×20.1_mm.ai`, exported by Hassan, sha256 `e2834d86a22f50085f76f0c344a20b20d50023a26a645d7e34f7b8e47164978a`. Units mm, X right, Y down.
- Defaults: Manufacture 150.6 × 100.6 × 20.1 mm, 350 g white 0.5 mm. No Details panel.

In 350 g white the local cuts lie within 0.04 mm and the creases within 0.01 mm of the .ai, both ways. The bleed is up to 0.21 mm off in the corners between the quarter rounds and the outer lid.

Pacdora draws the overall size below and right of the sheet (480 × 166.8 mm), but only while its tab is in front. It draws length low on the base (three quarters down), width at three quarters, height on the wall behind at a quarter; so do we.

## Rules

`t` is the board, 1 mm in every flute (1, 1.2 and 1.5 mm give the same sheet).

| What | Rule |
|---|---|
| Flap on the back and front wall | `W/8`, whole mm, 10 to 35 mm, at most `L/2` |
| Outer lid | `L − t`; corner rounds 1 mm up to 50 mm of width, 2 mm up to 150, then 3 |
| Inner lid | `L − flap`, `W − 4t` |
| Tear lines | angle `atan(0.4 L/W)` in whole degrees, 15° to 30°, at most `atan(L/W)`; long side `W/3`, whole mm |
| Creased stretches in them | `3t`, at most 2.5 mm; `t` on a box up to 50 mm wide |
| Tongue | chord `W/5`, at most 40 mm; depth at most `W/20` and 7.5 mm |
| Slot | bow a quarter of the tongue; `2t` further from the crease than the tongue |
| Quarter rounds, outer lid's end | `D − t` |
| Dust flaps, inner lid's end | `L/10`, whole mm, 5 mm or more, at most `D`; slope 15° |
| Bleed | 3 mm in paper, 5 mm in flutes |

Info at the default size, inner and outer: 150 × 100 × 20 and 151 × 101 × 21.5 mm in 350 g white. Every board read is in the test.

## Materials

White 210 to 400 g, kraft 190 to 350 g, art 200 and 350 g, N flute, F flute, and the custom ones. Kraft 120 g and E flute upwards are greyed, the flutes the same at 60 × 40 × 12, the default and 400 × 300 × 80 mm.

Sheet, cut, crease and bleed were read in white 210, 250, 350 and 400 g, N, F and custom corrugated. The other papers use the same rule at their own thickness.

## 3D order on Pacdora

Dust flaps, then both ends with the back and front walls (0.36), the flaps on the walls (0.57), the inner lid (0.86), the outer lid. The local 3D follows it; the shares of the slider are read by eye.

## Range check, 2026-12-28

78 sizes in 350 g white, all match. Two notes:

- Where the tear lines lean less than 30°, Pacdora's cut path runs a little past the corners of the lid's end and back over itself. It cannot be seen in the drawing and adds up to 1.6 mm to its cut length. We draw the line once; the check adds `4r · sin(60° − 2a) · sin a`.
- The Info panel's "Cut length" is up to 0.8 mm less than the length of the lines drawn. The lines are what we compare.

See [range-check.md](range-check.md).

## Not checked

- Sizes in inches; Pacdora's Inner and Outer size modes.
- Pacdora takes heights from about 10 mm. The editor's own minimum is 20 mm.

Check: `tearOpen114090.test.ts`, `tearOpen114090.range.test.ts`, reference `reference/tear-open-114090.json`.
