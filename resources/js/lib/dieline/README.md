# Dieline engine (Dev 1)

`generateDieline(params: BoxParams): DielineResult` is the only function the editor, the 3D view and the exporters call.

## Conventions (everyone relies on these)

- All output is **millimetres**, whatever `params.unit` is (`'in'` input is converted).
- X grows right, Y grows **down** (same as SVG and Fabric). 1 Fabric scene unit = 1 mm.
- The cut outline starts at `(0, 0)`. `overallSize` is the cut outline size; the bleed (3 mm) goes into negative coordinates.
- `Panel.hinge` is the crease shared with `Panel.parentId`. The root panel (base) has no parent.
- `Panel.foldAngle` is in degrees. A positive angle always folds the panel towards the inside of the box. The 3D builder (`lib/three/foldTree.ts`) works out the rotation direction from the hinge.
- Paths only use `M`, `L` and `Z` commands, so they are easy to mirror (`mirrorPathX`) and export.
- Cut lines are every panel edge except the hinges, with shared edges drawn once so the cutter never runs the same line twice.

## Files

| File                                                  | What it does                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `index.ts`                                            | `generateDieline`, `validateParams`, `isStyleSupported`, limits                             |
| `geometry.ts`                                         | points, polygons, union (clipper2-js), bleed grow / safe shrink, segment merge, SVG paths   |
| `result.ts`                                           | panels → `DielineResult` (cut / crease / bleed / safe / size)                               |
| `styles/mailer.ts`                                    | Mailer box (roll-end front tuck)                                                            |
| `styles/tuck.ts`                                      | Reverse tuck and straight tuck cartons                                                      |
| `styles/trays.ts`                                     | Tray, burger box (tray + lid with lips) and sleeve                                          |
| `styles/parts.ts`                                     | Shared flap shapes (tapered flaps, chamfered tuck flaps) and mm conversion                  |
| `styles/options.ts`                                   | Shared options: window cut-out, hole shapes, bottom closures (tuck / snap lock / auto lock) |
| `styles/shipping.ts`                                  | Corrugated shipping box: RSC 0201, HSC 0200, full overlap 0203 (`options.flaps`)            |
| `styles/trays-extra.ts`                               | Self-locking tray, tuck top tray (cake / pizza), counter display, box insert                |
| `styles/two-piece.ts`                                 | Folding lid & base (the rigid one's trays, in paperboard)                                   |
| `styles/handle.ts`                                    | Gable box, carry handle box, flip top box                                                   |
| `styles/pillow.ts`, `bag.ts`, `polygon.ts`, `flat.ts` | Pillow box, shopping bag, hexagon / octagon box, envelope and folder                        |

## Options (variants)

`params.options` (`BoxOptions`) changes a base style without a new generator: `bottom`, `window`,
`hangTab`, `sides`, `flaps`, `holes`. `STYLE_OPTIONS` in `index.ts` says which style understands
which option; the editor shows only those controls and `App\Models\Product::STYLE_OPTIONS` (keep the
two in step) does the same in the admin. A product saved with options is a variant, e.g.
"Window Box" = reverse tuck + `{ window: true }`.

Panels can also carry `holes` (cut-outs), `creases` (extra crease lines the 3D view doesn't fold),
`slits` (short cuts inside a panel the 3D view ignores, e.g. the nicks at a tuck crease's shoulders),
`hingePath` (a curved crease; 3D folds on the straight `hinge`) and `hingeKind: 'bend'` / `bends`
(the board bends with no crease and no cut, used by the pillow box).

`styles.test.ts` checks every style: one root, no overlapping panels, no cut along a crease, and that it folds (via `lib/three/foldTree.ts`) into a box of the requested inside size.

`clipper2-js` 1.2.x `InflatePaths` returns broken outlines, so offsets are done in `geometry.ts` and only `Clipper.Union` is used.

## Adding a style

1. Add `styles/<style>.ts` that returns `Panel[]` and wraps it with `buildDielineResult`.
2. Add the name to `BoxStyle` (`types/design.ts`), register it in `GENERATORS` (and `STYLE_OPTIONS` if it takes options) in `index.ts`.
3. If its root panel is a wall rather than the base, add it to `UPRIGHT_STYLES` in `lib/three/foldTree.ts`.
4. Add it to `Product::STYLES` (and `STYLE_OPTIONS`) and give it a product (seeder + migration).
5. Add a case to `styles-extra.test.ts` (sound sheet, folded size, snapshot).

## Fixture

`resources/js/fixtures/mailer.json` is the default mailer (220 × 160 × 70 mm, 1.5 mm board) for Dev 2 and Dev 3 to use as mock data. `mailer.test.ts` fails if it gets out of date. Regenerate it with:

```
UPDATE_FIXTURES=1 npm test
```
