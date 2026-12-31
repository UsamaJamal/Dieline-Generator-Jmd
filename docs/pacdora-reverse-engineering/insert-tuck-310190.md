# Folding Insert · 310190

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-folding-inserts-inserts-dividers-dieline-310190) supplied the stock labels, board thickness, sheet dimensions and visible SVG paths on 22 December 2026. The [catalogue](../pacdora-catalogue-2026-12-21.csv) links model 362, stock 5 (E-flute), to `custom-dimensions-tuck-end-folding-inserts`. The local style is `insert-tuck`, base commit `448676c`. The measurements use Manufacture dimensions **302 × 202 × 52 mm**, factory flaps and the selected stock setting. The table gives local stock identifiers. Numeric IDs for the other grades were unavailable in the editor.

The [normalized measurements](../../resources/js/lib/dieline/reference/insert-tuck-310190-editor.json) retain the paths, every score and all face masks. [The initial E-flute capture](inserts-310140-310190.md) remains separate. The [production stock table](../../resources/js/lib/dieline/reference/insert-tuck-310190-stock.json) restricts the measured bleed export to these grades and calipers. The test subtracts the editor margin displacement of 5 mm from each bleed coordinate before comparing layers.

## Stock measurements

| Picker stock | Caliper (mm) | Sheet width × height (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: |
| `art-200g` | 0.2 | 716 × 560 | 5 |
| `art-350g` | 0.32 | 714.8 × 560 | 5 |
| `art-custom` | 0.2 | 716 × 560 | 5 |
| `corrugated-a` | 5 | 668 × 560 | 5 |
| `corrugated-aa` | 10 | 618 × 560 | 5 |
| `corrugated-aaa` | 15 | 568 × 560 | 5 |
| `corrugated-ab` | 8 | 638 × 560 | 5 |
| `corrugated-ac` | 9 | 628 × 560 | 5 |
| `corrugated-aca` | 14 | 578 × 560 | 5 |
| `corrugated-b` | 3 | 688 × 560 | 5 |
| `corrugated-baa` | 13 | 588 × 560 | 5 |
| `corrugated-bac` | 12 | 598 × 560 | 5 |
| `corrugated-bb` | 6 | 658 × 560 | 5 |
| `corrugated-bc` | 7 | 648 × 560 | 5 |
| `corrugated-bcb` | 11 | 608 × 560 | 5 |
| `corrugated-be` | 4 | 678 × 560 | 5 |
| `corrugated-c` | 4 | 678 × 560 | 5 |
| `corrugated-custom` | 1.5 | 703 × 560 | 5 |
| `corrugated-e` | 1.5 | 703 × 560 | 5 |
| `corrugated-f` | 1.2 | 706 × 560 | 5 |
| `corrugated-n` | 1 | 708 × 560 | 5 |
| `kraft-190g` | 0.26 | 715.4 × 560 | 5 |
| `kraft-250g` | 0.33 | 714.7 × 560 | 5 |
| `kraft-350g` | 0.46 | 713.4 × 560 | 5 |
| `kraft-custom` | 0.5 | 713 × 560 | 5 |
| `white-210g` | 0.27 | 715.3 × 560 | 5 |
| `white-250g` | 0.35 | 714.5 × 560 | 5 |
| `white-300g` | 0.42 | 713.8 × 560 | 5 |
| `white-350g` | 0.5 | 713 × 560 | 5 |
| `white-400g` | 0.55 | 712.5 × 560 | 5 |
| `white-custom` | 0.5 | 713 × 560 | 5 |

At this preset the sheet width in millimetres follows 718 − 10 × caliper. The lid remains 302 × 202 mm, the base loses two board thicknesses in length and one in width. Each rolled end spans 208 mm less four board thicknesses. The tuck and side flap mitres are 45°. The existing 2D generator reproduces these coordinates. The new stock guard also exports the 5 mm DXF bleed for the measured profiles.

## 2D result

[The comparison](../../resources/js/lib/dieline/tuck310190Grades.test.ts) switches stock through the editor store and checks the entered Manufacture dimensions, 17 face masks, one closed cut, 16 scores and one bleed outline. It also verifies that a four-decimal inch display preserves the DXF. All 31 measured cases passed the two-way sampled DXF comparison. The tolerance of 0.02 mm covers coordinate rounding and the sampled offsets. The maximum observed errors were 0.000001 mm on cuts, 0.000001 mm on scores and 0.000693 mm on bleed.

The editor permits multiwall stock on this insert. BAA at 13 mm reaches one quarter of the 52 mm height. The ordinary 10 mm board limit and depth check are bypassed only when a board thicker than 10 mm has its own matching 310190 stock ID, caliper, unedited flap settings and measured dimensions. The tests verify validation for a stock change and reject thick stock when the preset, dimensions or thickness change.

The comparison covers only the listed settings. Other custom thicknesses, edited dimensions, flap overrides and unmarked saved designs retain their original behavior. 3D appearance and motion are outside this comparison.

## Parametric fixes, 30 December 2026 (no new Pacdora readings)

Local audit only; nothing below claims a changed-size Pacdora reading. The sheet rule the preset rows fix is width `L + 8H - 10t`, height `2W + 3H`, bleed 5 mm on paper and board alike. Fixed: custom or edited calipers at the preset (custom corrugated to 15 mm, AAA edited inside 14-15) now validate, keep the Manufacture heading and export the bleed outline instead of failing the 10 mm limit; the preset in inches keeps the N-AAA menu, the 15 mm custom top and the custom opening calipers; empty options or a bleed-only flap entry no longer drop the preset, and a set bleed is honoured by the generator and `resolveFlaps` (was 3 mm there); AC-AAA are greyed rather than hidden off-preset; lid and base are split at their partial scores at every size, as the captured faces are. Pinned by `tuck310190Parametric.test.ts`.

Not checked: Pacdora at any changed L/W/H (sheet, cut and crease lengths, tuck and side-flap mitres when `L < 2H`, end-tube widths at thick board), material menu and custom top by size, stock kept or downgraded after a size edit, least and most size on paper and on AAA, custom thickness steps at a large size, inner/outer Info values, Flap Details presence and values, label places at changed sizes, inches on a fresh project, bleed at changed sizes, 3D at small, large and thick sizes. The box stays In progress until those are read.
