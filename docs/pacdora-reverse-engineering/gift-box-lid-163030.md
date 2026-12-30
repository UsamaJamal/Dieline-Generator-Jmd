# Gift box with lid (163030)

Hassan, 2026-12-28. Starting revision `c3616b6`.
New product `gift-box-with-lid`, new style `platform-lid-base`. There was no local geometry before.

- Source: [Pacdora 163030](https://www.pacdora.com/dielines-detail/custom-dimensions-box-with-lid-and-inserts-dieline-163030), signed in, Info panel, canvas labels and drawn lengths read on 2026-12-28.
- Geometry reference: `gift_box_with_lid_100.6×100.6×100.6_mm.ai`, exported by Hassan, sha256 `9b8808e43dc477be8891a11fc1753d2f9eeb5bf5ac99fa28da831d652fa4788c`. Units mm, X right, Y down.
- Defaults: Manufacture 100.6 × 100.6 × 100.6 mm, 350 g white 0.5 mm. No Details panel.

In 350 g white the local cuts lie within 0.1 mm, the creases within 0.01 mm and the bleed within 0.25 mm of the .ai, both ways.

Pacdora draws the overall size of both pieces: the box left and below (500 × 301.8 mm), the lid right and below (213.2 × 437.9 mm). Length lies across the floor three quarters down, width down it at a third, height on the back wall at two thirds; so do we.

## Rules

`t` is the board, no less than 0.2 mm. Flute rules start above 0.8 mm: custom corrugated of 0.8 mm is still drawn as paper (read 2026-12-29).

| What | Rule |
|---|---|
| Corner quarter circles | radius `H`; in flutes the middle is cut away up to `H/2` |
| Platform neck | `H/3`, whole mm |
| Platform | inset 1 mm (0 up to 0.2 mm board, 3.5 or 4 in flutes); depth `W − 1 − 2 max(0.25, t)`; legs `H − neck − 2t`, sides lean 5° |
| Round opening | two thirds of the shorter side |
| Lid | `L + 5`, `W + 5`, in flutes `+ 6.5` |
| Lid height | paper `H − 10`, but at least `min(H, W/3)`; flutes `H − 5` |
| Hem | 15 mm, the glue flap or a fifth of the lid's height, whichever is most; at most the lid's height − 0.5 |
| Dust flaps | a third of the lid's length, whole mm, at most its width |
| Outer top | lid's width `− 2t`, in flutes `− t`; inner top `− 4t` |
| Bleed | 3 mm in paper, 5 mm in flutes, round the glue flap too |

Fitted to the cut lengths and not seen as numbers: the dust flap's corner radius (`B/10 + 0.3`, at most a quarter of the flap), the inner top's lean (`B/20`, at most 5 mm), the leg's corner radius (a tenth of the leg, at most 3 mm).

## Materials

White to 400 g, every kraft, art, N, F and E flute, and the custom ones. B flute and thicker are greyed. E flute is greyed at 60 × 60 × 60 mm and offered at 61 × 60 × 60, 80 × 60 × 60, 100.6 × 60 × 100.6 and the default; it is taken to depend on the length alone.

## 3D order on Pacdora

The gussets fold in half onto the back and front wall, the platform's legs, then the platform over the back wall into the box while the walls rise. The lid folds into a tube beside it, its dust flaps and tops close, and it comes down over the box. About 10 mm of the box shows below it. The local 3D follows it; the shares of the slider are read by eye.

## Range check, 2026-12-28

24 sizes in 350 g white. Sheet and crease length match at all of them. The cut length is within 0.8 mm, a wider limit than the usual 0.15 mm, because of the fitted radii. Twelve boards were read at the default size, and N and E flute at three more sizes. See [range-check.md](range-check.md).

Pacdora's limits: length ≤ 300 mm, length ≥ width, height ≤ 1.4 × width. They are not enforced in the editor.

## Not checked

- Sizes in inches; Pacdora's Inner and Outer size modes; the Info sizes in other boards than 350 g white.

Check: `giftBoxLid163030.test.ts`, `giftBoxLid163030.range.test.ts`, reference `reference/gift-box-lid-163030.json`.
