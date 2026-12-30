# Square box (10001001)

Hassan, 2026-12-28. Starting revision `135fb2d`.
New product `square-box`, new style `square-box`. There was no local geometry before.

- Source: [Pacdora 10001001](https://www.pacdora.com/dielines-detail/custom-dimensions-square-cardboard-box-dieline-10001001), signed in, Info and Details panels, canvas labels and drawn lengths read on 2026-12-28.
- Geometry reference: `square_box_60×60×60_mm.ai`, exported by Hassan, sha256 `400cad7f3604fcd576b4b5f5adcccb99adc86f1fc8b4ec2aeb694d0d341aea8f`. Units mm, X right, Y down.
- Defaults: Manufacture 60 × 60 × 60 mm, 350 g white 0.5 mm.

A tuck end box with its lids on opposite walls. Lids, tuck flaps and dust flaps are those of 103010 (`tuck-ends.ts`), the sizes come from `squareBox` in `flapSpecs.ts`.

Pacdora draws the overall size below and right of the sheet (252.5 × 205 mm), but only while its tab is in front. It draws length on the back, width on the side beside it and height on the front; so do we. Its Info panel gives only the Manufacture size and the lengths, no inner or outer size.

## Rules

| What | Rule |
|---|---|
| Tuck flap | under 40 mm long `min(10, floor(D/4))`; then 11, from 60 mm 13, from 100 mm as on 103010 |
| Lock slit | 6, 8 or 11 mm (steps at 65 and 150 mm of length); `floor(L/7)`, 3 mm or more, where length is under 30 or width up to 30 mm |
| Dust flap | 11 mm or more; its foot `L/10` under 30 mm of length |
| Narrow box, width up to 30 mm | dust flap shoulders 2 mm, corner rounds 1 mm |
| Bleed | 3 mm in paper, 5 mm in flutes |

## Boards at the default size

| Board | mm | Sheet W × H | Cut | Crease |
|---|---|---|---|---|
| Art 200 g | 0.2 | 252.5 × 205.4 | 1116.435 | 694.7 |
| White 210 g | 0.27 | 252.5 × 205.2 | 1116.118 | 694.55 |
| White 250 g | 0.35 | 252.5 × 205.35 | 1117.058 | 691.851 |
| White 300 g | 0.42 | 252.5 × 205.12 | 1117.07 | 691.115 |
| White 350 g | 0.5 | 252.5 × 205 | 1117.081 | 690.405 |
| White 400 g | 0.55 | 252.5 × 205.45 | 1116.702 | 689.812 |
| N flute | 1 | 252 × 205 | 1115.668 | 684.411 |
| F flute | 1.2 | 252 × 204.8 | 1115.791 | 682.408 |
| E flute, custom | 1.5 | 252 × 204.5 | 1115.912 | 679.615 |

Ours: sheet and crease the same, cut within 0.15 mm.

## Materials

White 210 to 400 g, kraft 190 to 350 g, art 200 and 350 g and the custom papers; kraft 120 g is greyed. The flutes follow the length, whatever the width and height (20 sizes read):

| Length | Flutes |
|---|---|
| up to 30 mm | none, and 400 g white is greyed |
| 31 to 60 mm | N, F, E and custom, none over 1.5 mm |
| 61 to 161 mm | B as well |
| 165 to 210 mm | C and BE as well |
| from 211 mm | A as well |

## 3D order on Pacdora

The walls close into a tube (0.28), then the bottom's dust flaps (0.47) and lid (0.68), then the top's dust flaps (0.89) and lid. The local 3D follows it; the shares of the slider are read by eye.

## Range check, 2026-12-28

87 of 87 sizes in 350 g white match, from 20 to 500 mm long. See [range-check.md](range-check.md).

## Not checked

- C, BE and A flute sheets on long boxes: they follow the rule of 103010, and their opening thickness (4, 4 and 5 mm) is taken over from 150022.
- Where C and BE start between 161 and 165 mm.
- The custom paper's limit of 0.5 mm up to 30 mm long is taken over from 114070.
- Flute sheets at sizes other than the default, sizes in inches, and Pacdora's other size modes.

Check: `squareBox10001001.test.ts`, `squareBox10001001.range.test.ts`, reference `reference/square-box-10001001.json`.
