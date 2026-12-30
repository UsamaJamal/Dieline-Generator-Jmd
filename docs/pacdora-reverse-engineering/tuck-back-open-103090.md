# Custom dimensions tuck end boxes back open (103090)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `tuck-end-boxes-back-open`, new style `tuck-back-open`. There was no local geometry before.

- Source: [Pacdora 103090](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-back-open-dieline-103090), signed in, Info panel and canvas labels read on 2026-12-23.
- Geometry reference: `tuck_end_boxes_back_open_204×139×130_mm.ai`, exported by Hassan, sha256 `0bd206aa80af7c344dbd4f65c0d18272c44b07310adb69fed0a369a592e8f6fd`. Units mm, X right, Y down.
- Defaults: Manufacture 204 × 139 × 130 mm, E-flute 1.5 mm.

In E-flute the local cuts and creases lie within 0.06 mm of the .ai and the bleed within 0.5 mm (one corner beside the glue flap), both ways.

## Measured at the default size

Pacdora's figures. The local sheet is equal within 0.05 mm and the crease within 0.5 mm.

| Board | mm | Sheet W × H | Cut | Crease | Inner L | Outer L |
|---|---|---|---|---|---|---|
| White 210 g | 0.27 | 710.5 × 391 | 4169.57 | 1902.72 | 203.7 | 204.24 |
| White 350 g | 0.5 | 710.5 × 391 | 4168.41 | 1902.72 | 203.4 | 204.4 |
| White 400 g | 0.55 | 710.5 × 391.15 | 4169.68 | 1905.68 | 203.3 | 204.4 |
| N flute | 1 | 710 × 391 | 4166.78 | 1903.72 | 203 | 205 |
| F flute | 1.2 | 710 × 391 | 4167.51 | 1905.72 | 203 | 205.4 |
| E flute | 1.5 | 710 × 390.5 | 4167.34 | 1900.15 | 202 | 205 |
| B flute | 3 | 710 × 389.5 | 4164.72 | 1888.33 | 200 | 206 |
| C and BE flute | 4 | 710 × 389 | 4162.57 | 1882.96 | 199 | 207 |

The sheet barely changes with the board on Pacdora too: what moves is the fold offset (0.5 mm in paper, N and F, 1 in E, 2 in B, 2.5 in C and BE), the slits and the small radii.

Also read on the canvas and equal here: 710.5 × 391 in white 250 and 300 g, kraft 190 g and art 350 g.

## Known differences

- Pacdora counts the ends of the two slits beside the tongue twice in its cut length (they are drawn twice in the .ai). Without that the cut is within 2.5 mm (0.06 %).
- The slit height for each board (1, 2 or 3 mm, 4.5 mm in B, 5 mm in C and BE) was worked out from the crease lengths; the B flute radii partly from pictures.
- What the codes SA, SD, X, Y, X1, Y1, A2 and ATT in the Details panel stand for was taken from the drawing: their values are hidden without a paid plan.
- White 250 and 300 g, kraft and art boards follow the rule of the papers above. Kraft 120 g and A flute and thicker are greyed on Pacdora and here.
- Other box sizes: see the range check below.
- 3D folding was not compared with Pacdora.

Check: `tuckBackOpen103090.test.ts`, reference `reference/tuck-back-open-103090.json`.

## Range check, 2026-12-28

41 of 64 sizes match. The others have the right sheet and creases; the cut is 0.2 to 3 mm off. The bleed is 5 mm in every flute, N included. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
