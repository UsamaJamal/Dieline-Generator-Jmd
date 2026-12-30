# Custom dimensions tray boxes ribbon holes (120260)

Hassan, 2026-12-29. Starting revision `c3616b6`.
New product `custom-dimensions-tray-boxes-ribbon-holes`, new style `ribbon-tray`. There was no local geometry before.

- Source: [Pacdora 120260](https://www.pacdora.com/dielines-detail/custom-dimensions-tray-boxes-ribbon-holes-dieline-120260), signed in, Details and Info panels, canvas labels and drawn lengths read on 2026-12-29.
- Geometry reference: `tray_boxes_ribbon_holes_121×123×83_mm.ai`, exported by Hassan, sha256 `888cf82844b4afb1a3e107fcfed93673442519b1ee37bc4d94f1d5ce935e387e`. Units mm, X right, Y down.
- Defaults: Manufacture 121 × 123 × 83 mm, 1 mm N flute.

At the default the local cuts lie within 0.13 mm (curves drawn in short lines), the creases within 0.01 mm and the bleed within 0.2 mm of the .ai, both ways.

Pacdora draws the overall size (333 mm below, 533.5 mm on the right) and so do we. Length lies three quarters down the floor, width at three quarters across it, height on the back wall at a quarter.

## Rules

`t` is the board. `d` is what the front wall is lower by: `0.6 t` to 0.05 mm in paper, to 0.5 mm (at least 0.5) in flutes.

`step` is 0.5 mm up to 40 mm length, 1 up to 60, 3 up to 160, 4 up to 210 and 5 above.

| What | Rule |
|---|---|
| Side walls | `H − 2d` |
| Front wall | `H − d` |
| Fold offset, R | 0.5 mm up to 0.5 mm board, above that `d`, at most `step` |
| NX, NY | `2 × offset + 1`, whole mm, 2 to 6, at most `2 × step` |
| Ribbon holes R2 | NX, but 3 to 5 mm |
| Tray flaps | two fifths of `L`, whole mm, at most `(L − 10) / 2` rounded down |
| Dust flaps | `L / 5`, whole mm |
| Notch R3 | `L / 3`, whole mm, at most half the dust flap's width |
| Notch SP | `L / 10`, whole mm |
| Inner lid | `W − t`, at most `step` shorter than `W` |
| Round opening | radius `L / 4` or a third of the inner lid, whichever is less, whole mm |
| Bleed | 5 mm in every board read, paper too |
| Inner size | `L − 2d`, `W − 2d − 2 × offset`, `H − 2t − 2d` |
| Outer size | `2(t − d)` more each way |

In a long narrow box SP is more than R3. Pacdora then keeps the notch's ends and draws the short arc between them; so do we (400 × 60 × 60 mm).

## Materials

White 210 to 400 g, kraft 190 to 350 g (120 g is greyed), art, and the custom ones at every size read. The flutes grow with the box: none under 40 mm length, N and F from 40, to B from 60, to BE from 160, to A from 210 mm. A long box needs its width too (B at 70, BE at 80, A at 100 mm).
A low, wide box opens one step less: 100 × 100 × 31, 121 × 123 × 31, 60 × 123 × 31 (E) and 200 × 123 × 31 mm (B); 100 × 60 × 31 mm is not affected and neither is 210 × 123 × 30. The local rule is `W > 3H`, which fits all of them but is a guess.

## 3D order on Pacdora

Tray flaps, then the side walls with the dust flaps, front wall, inner lid, back wall, outer lid. The local 3D follows it; the shares of the slider are read by eye.

## Range check, 2026-12-29

28 sizes in N flute and 5 in 350 g white: sheet, crease and cut length match at all of them. Nine boards were read at the default size, B to A flute at 210 × 123 × 83 mm, B at 60 × 60 × 61, F at 45 × 60 × 60 and A at 500 × 300 × 200 mm. See [range-check.md](range-check.md).

## Not checked

- Sizes in inches; Pacdora's Inner and Outer size modes; custom thicknesses inside a flute's range.
- The smallest and largest values of the Details panel: changing them needs a paid plan on Pacdora, so ours are our own choice.

Check: `ribbonTray120260.test.ts`, `ribbonTray120260.range.test.ts`, reference `reference/ribbon-tray-120260.json`.
