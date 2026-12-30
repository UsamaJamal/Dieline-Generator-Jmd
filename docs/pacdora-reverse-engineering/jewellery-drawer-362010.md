# Jewellery drawer box (362010)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `jewellery-drawer-box`, new style `rigid-jewelry-drawer`. It is made as the rigid drawer 362011 is and uses its sheets (`rigid-extra.ts`); the two older drawers' own output is unchanged. There was no local geometry before.

- Source: [Pacdora 362010](https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-drawer-box-dieline-362010), signed in, Info panel read on 2026-12-23. Pacdora has no Details tab and no material list for it, only a thickness (0.5 to 4 mm).
- Geometry reference: `jewellery_drawer_box_184×104×42_mm.ai`, exported by Hassan, sha256 `3edb03759430a02686abe0a726cf561c83a401401695ef03db0dc8929378aec0`. Units mm, X right, Y down, each sheet from its own cut corner.
- Defaults: Manufacture 184 × 104 × 42 mm, 2 mm greyboard, wrap paper. Bleed 3 mm on the papers, none on the boards.

## Measured at 2 mm

| Sheet | Size mm | Cut and crease against the .ai |
|---|---|---|
| Hard board paper on the back panel of the exterior box | 48 × 110 | equal (0.05 mm) |
| Hard board paper of exterior box | 187 × 316 | equal |
| Wrapping paper of exterior box | 257.4 × 336.6 | equal |
| Hard board paper of interior box | 268 × 188 | equal, with the 3 × 18.5 mm slot for the pull |
| Wrapping paper of interior box | 314.3 × 234.3 | equal, with the cut over the slot |

Bleed is up to 0.27 mm off at the sleeve wrap's lower right corner, else equal.

## Board thickness

| Board mm | Inner, Pacdora and local | Outer, Pacdora and local | Local sleeve board | Local back panel |
|---|---|---|---|---|
| 2 | 180 × 100 × 40 | 188 × 111 × 49 | 187 × 316 | 48 × 110 |
| 2.1 | 179.8 × 99.8 × 39.9 | 188.1 × 111.2 × 49.2 | 187.1 × 316.8 | 48.2 × 110.2 |
| 2.6 | 178.8 × 98.8 × 39.4 | 188.6 × 112.2 × 50.2 | 187.6 × 320.8 | 49.2 × 111.2 |
| 3 | not read | not read | 188 × 324 | 50 × 112 |

The tray board stays 268 × 188 at every thickness.

## Not verified

- Only the 2 mm sheets were compared line by line. Notches, bridges and rounds at other boards follow the recorded sheets of 362011 (1.5 to 3 mm).
- At other box sizes the notch spacing (a fifth of the strip), the side notches (half the height) and the sleeve's 15 mm shoulder follow 362011 and 36201101; the slot stays 3 × 18.5 mm. These are guesses.
- 3D: the tray slides out on the right, the slot's wall first. Not compared with Pacdora.

Check: `jewelleryDrawer362010.test.ts`, reference `reference/jewellery-drawer-362010.json`.

## Range check, 2026-12-28

34 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
