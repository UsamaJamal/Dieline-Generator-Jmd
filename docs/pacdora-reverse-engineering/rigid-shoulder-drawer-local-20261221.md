# Rigid shoulder and drawer checks, 21 December 2026

The inputs come from the [catalogue fixture](../../resources/js/fixtures/dielines/catalogue-added-20261221.json) in the working tree based on `448676c`. All dimensions below are in mm.

| Local slug | Input and interpretation | Preset options | Individual sheets |
| --- | --- | --- | --- |
| `rigid-shoulder` | 184 × 134 × 77 Manufacture, 180 × 130 × 75 inside at 2 mm | 20 turn-in, 30 lid depth, 10 shoulder, 1.5 legacy lid clearance | Four boards and their four wraps |
| `rigid-drawer` | 180 × 120 × 45, drawer board fold lines | 16 turn-in, 1.5 clearance, ribbon pull enabled in the preset | Two boards, two wraps and a floor liner |

## Shoulder reference

[Pacdora 360180](https://www.pacdora.com/dielines-detail/custom-dimensions-box-with-lid-book-box-dieline-360180) was identified by the editor title, eight-piece layout and default 184 × 104 × 50 Manufacture measurements. The [captured drawings](../../resources/js/lib/dieline/reference/rigid-360180-editor.json) use the larger catalogue size above for each of the four custom board thicknesses. The local greyboard IDs are `greyboard-1-5`, `greyboard-2`, `greyboard-2-5` and `greyboard-3`. The captures do not establish a separate wrap stock ID.

The measured base board stays 338 × 288 and the lid board stays 244 × 194. With core thickness t, the neck board is 315.8 − 4t wide and 117 − 2t high. The 10 mm exposed shoulder follows from the neck height after subtracting the clear base and lid heights. The end tabs alternate every quarter of the neck height and are one core thick. The two wrap rim scores are t + 0.5 apart. These values apply only to the measured setup. The older shoulder design retains its 18 turn-in, 35 lid depth and 20 shoulder.

The [per-sheet test](../../resources/js/lib/dieline/rigidCoreSvgOverlay.test.ts) uses an independent SVG parser and checks the exported DXF in both directions, aligning the cut origin once for all layers. It accounts for the editor bleed's −3, −3 translation. All 32 pieces passed at a 0.02 mm tolerance for arc sampling and DXF rounding. Maximum sampled distances were 0.001109 mm for cuts, 0.000001 mm for creases and 0.000547 mm for bleed. Run `npm test -- --maxWorkers=1 rigidCoreSvgOverlay -t 360180` to repeat. These comparisons check exported geometry against the captured SVGs used for the preset. They do not validate other dimensions or a separate native CAD file.

## Combined sheets and local assembly

Both presets start with a 2 mm board and `wrap-paper`. The [tests](../../resources/js/lib/dieline/rigidShoulderDrawerLocal.test.ts) use `withBoard` for 1.5, 2, 2.5 and 3 mm cores, keeping the wrap and flap settings fixed. The shoulder inside dimensions change with the board to maintain the same Manufacture size. The drawer floor fold lines stay fixed while the liner shrinks to clear the walls.

For each core the tests parse the combined DXF and every individual DXF. They check mm units, finite cut and fold lines, a crease-free drawer liner, the cut extents and 3 mm bleed on printed parts. Board sheets have no BLEED entities. The tests compare total line lengths separately for CUT, FOLD and BLEED because a polygon offset may split collinear segments. Lengths and extents must agree when compared to two decimal places. Saved designs without a new catalogue flag keep their earlier export behavior.

The local assembly checks cover open, halfway and closed positions. They check the exposed shoulder band, neck placement and lid lift, then the drawer's closed fit, sliding direction and liner motion. They do not verify a separate ribbon attachment, print registration, material appearance or Pacdora 3D parity.

## Reference exclusions

- The [older shoulder fixture](../../resources/js/lib/dieline/rigidShoulderPacdora.test.ts) records dimensions from `box_with_lid_book_box_7.2441×4.0945×1.9685_in.ai`. It uses 179 × 99 × 47.5 inside, 2.5 board, 20 turn-in, 30 lid depth and 11 shoulder. It cannot validate the catalogue input.
- The header of the local export `shoulder_box_neck_box_11.9803×8.0433×4.0217_in.pdf` identifies Pacdora 360120. Its five pages and 300 × 200 × 100 inside dimensions differ from this eight-sheet model.
- The [square drawer](rigid-cad-20261221.md) with Pacdora ID 36201101 is a separate catalogue product. Its measurements are confined to that product.

Run `npm test -- --maxWorkers=1 rigidShoulderDrawerLocal` to repeat these local checks. Set `LOCAL_RIGID_REPORT` to an output file path to save the per-sheet metrics and assembly bounds.
