# FEFCO 0409 native exports, template 151010

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-hexagonal-flip-top-boxes-flip-top-dieline-151010)
and local `fefco-0409-gift` use 305 × 202 × 62 mm Manufacture inputs.
These checks use default flaps and the 62 mm crease-to-crease spine.
The local baseline is `448676c2136601f48f154ec0a17b9d533dd667e1`.
All twelve originals have a Pacdora download origin, DXF units code 4 (mm)
and a BLEEDS outline extending 5 mm beyond CUT on all four sides.

## Stock identification

The DXF filenames and metadata do not specify a material. The links below
use dated exports, recorded stock selections and geometric measurements.
Download suffixes and calipers alone do not identify a stock.

* The [18 December live notes](../pacdora-live-fixture-notes.md) record
  fresh exports of C, B, white 350 g and kraft 350 g with four distinct
  sheet sizes. These are the only four downloads of this size and template
  from that date. Each matches one of those sizes and its independent
  [recorded vertical crease length](../../resources/js/lib/dieline/fefco0409.test.ts).
  Later same-size or custom exports were excluded.
* The [named A and AB selections](../../resources/js/components/editor/fefco0409Picker.test.tsx)
  map to `151010-a5` and `151010-ab7`. The [native measurement tests](../../resources/js/lib/dieline/fefco0409MeasuredStock.test.ts)
  record vertical scores at x = 59, 261, 323, 530 mm on A and
  57, 259, 321, 530 mm on AB. Among all 32 downloads, only files (4) and
  (5) match the respective full sheet, crease positions and lengths.
  The A file contains 26 bleed entities and AB contains 42, including
  the 16 additional slot reliefs. The later 7 mm sheets are 592.5 mm
  wide and have different crease positions.
* The [archived picker tests](../../resources/js/components/editor/fefco0409ExpandedPicker.test.ts)
  name F-flute, white 210 g, 300 g and 400 g, kraft 190 g and the
  manually entered 5.56 mm custom corrugated sample with distinct calipers
  and sheet dimensions. Exactly one of the 32 files matches each
  respective sheet. The [template-specific profiles](../../resources/js/lib/dieline/styles/fefco0409-profile.ts)
  also identify the allowances for each named stock. The
  [recorded F-flute picker setting](../../resources/js/lib/three/fefco0409MeasuredMenu.test.ts)
  is 1.2 mm. New selections on this Manufacture preset use that value.
  The stored 0.9 mm material-library value and saved drawings remain intact.

## Archive and results

All filenames start with `FEFCO_0409_five_panel_folder_(FPF)_305×202×62_mm`.
The table records the remaining suffix and the original local modification
time in UTC+05 on 18 or 19 December 2026. Each stock links to a byte-for-byte
copy. The [test](../../resources/js/lib/dieline/fefco151010Native.test.ts)
checks SHA-256 before loading every file.

| Stock | Caliper mm | Suffix | Local timestamp | Sheet mm | Vertical crease mm | Max bleed error mm | SHA-256 |
| --- | ---: | --- | --- | --- | ---: | ---: | --- |
| [corrugated-c](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-c-reference.dxf) | 4 | `.dxf` | 2026-12-18 20:18:12 | 591.5 × 441 | 297 | 0.004137 | `5c30184fe512a8bc0816a56629b9b0b11db8fefd029c94f2656aa6b7ae09fa6b` |
| [corrugated-b](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-b-reference.dxf) | 3 | `(1).dxf` | 2026-12-18 20:21:49 | 591 × 438 | 299 | 0.004137 | `d7910166ee544aad2180d71fb8a541d38e2d182a2d24a693df736b012d104c31` |
| [white-350g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-white-350g-reference.dxf) | 0.5 | `(2).dxf` | 2026-12-18 20:22:20 | 590.2 × 430.5 | 304 | 0.004133 | `60b620d1cc7b4bd9a890081955e97e7e22ae3a08587e45eee67c0367d1f1082d` |
| [kraft-350g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-kraft-350g-reference.dxf) | 0.46 | `(3).dxf` | 2026-12-18 20:22:52 | 590.16 × 430.38 | 304.08 | 0.004165 | `06c2a2f157473275b0ae312456377a703d6c149fba990c3026f1601e9430e628` |
| [corrugated-a](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-a-reference.dxf) | 5 | `(4).dxf` | 2026-12-19 18:23:43 | 592 × 444 | 295 | 0.004137 | `a0f83e32b3744b82f4dfe3f2bf2bd8a08a803137b0f66c26f1ae3d2706ea73bb` |
| [corrugated-ab](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-ab-reference.dxf) | 7 | `(5).dxf` | 2026-12-19 18:24:26 | 592 × 450 | 291 | 0.004137 | `b77d7752675a30139e2ad258dbcc3030e5696f15833be0f630e7fc331d8a725a` |
| [corrugated-f](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-f-reference.dxf) | 1.2 | `(8).dxf` | 2026-12-19 20:02:02 | 590.7 × 432.6 | 302.6 | 0.004133 | `33a4596c1548ebe46ca8f1de11b2d7e7ef834b74a32e12e6dac7657e12577e95` |
| [white-210g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-white-210g-reference.dxf) | 0.27 | `(13).dxf` | 2026-12-19 20:02:52 | 590.12 × 429.81 | 304.46 | 0.004137 | `ac1bf62b7c879be890819c2a79fe26e166f67b4700a98fc0acaf917743ca5d41` |
| [white-300g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-white-300g-reference.dxf) | 0.42 | `(15).dxf` | 2026-12-19 20:03:08 | 590.17 × 430.26 | 304.16 | 0.004155 | `3de9b84d425f66e32bf950a9b68246428fc7370bd459ea3ac87fdf2116014c62` |
| [white-400g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-white-400g-reference.dxf) | 0.55 | `(16).dxf` | 2026-12-19 20:03:16 | 590.2 × 430.65 | 303.9 | 0.004056 | `0e378ae90ed1fa69043e5ad73a8ec30b18b9408a19bd4480a47730fdd8a10d77` |
| [kraft-190g](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-kraft-190g-reference.dxf) | 0.26 | `(17).dxf` | 2026-12-19 20:03:28 | 590.11 × 429.78 | 304.48 | 0.004146 | `dfee6b4e49ccac295e4c608787261a923097f44265907ae50691ce8110f174f8` |
| [corrugated-custom (supplement only)](../../resources/js/fixtures/dielines/fefco-151010-305x202x62-corrugated-custom-reference.dxf) | 5.56 | `(26).dxf` | 2026-12-19 20:05:06 | 592.06 × 445.68 | 293.88 | 0.004136 | `c858c5379256a0d90f22a6e0a91595ad46f0517e689ebc91a9abddd1eb689362` |

On 22 December 2026, fresh picker selections produced a 5 mm default bleed
for each stock. The comparison aligns the cut origin once and samples
the native and generated DXF layers in both directions to 0.02 mm tolerance.
Maximum cut error was 0.009985 mm and crease error was below 0.000001 mm
on each selection.

The catalogue checks cover eleven native stock defaults. In file (26)
the custom caliper was entered manually. Starting custom from E inherits
1.5 mm. The 5.56 mm result is a separate inspection and does not count
toward the catalogue defaults. There are no file-specific stock labels to
distinguish BC from custom 7 mm in (11), (12), (27), (28), nor to separate
white and kraft custom 0.8 mm in (20) and (22). Their three respective
DXF layers coincide. The N-flute fallback caliper has no named paired
sheet. No other stock was assigned from thickness alone.

## Local fold check

During the original simultaneous wrap the end crossed the first wall by
up to 4.5 mm on B, 3.0 mm on white 350 g and 4.3 mm on kraft 350 g.
The additional sweeps found the same intersection on F (1.8 mm),
white 210 g (3.7 mm), white 300 g (5.6 mm), white 400 g (4.1 mm)
and kraft 190 g (3.7 mm). These crossings occurred at 61–69% progress.
The eight affected fresh presets now finish the cover fold at 70% before
closing the end by 92%. A, AB, C and the supplemental custom 5.56 mm
drawing retain their earlier motion. The test checks 501 positions per
drawing with a plane tolerance of 0.025 mm and an inside margin of 0.1 mm.
It found no crossings after the change. The correction left the sheet
geometry and print margin unchanged. Physical fit, Pacdora animation timing and
matched-camera appearance remain unverified.

Run `npm test -- --maxWorkers=1 fefco151010Native`.
