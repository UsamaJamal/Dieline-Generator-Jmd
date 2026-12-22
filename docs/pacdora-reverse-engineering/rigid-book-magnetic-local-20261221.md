# Rigid Book Style and Rigid Magnetic Closure

**Combined local checks passed on 21 December 2026.** The independent per-piece comparisons are recorded for [Rigid Book Style 360101](rigid-book-360101.md) and [Rigid Magnetic Closure 361011](core-361011-20261221.md). Book adopts 360101 for fresh selections. Its older six-piece design retains a different structure.

## Evidence and settings

The [catalogue snapshot](../../resources/js/fixtures/dielines/catalogue-added-20261221.json) agrees with [ProductSeeder](../../database/seeders/ProductSeeder.php). The tests use the working tree based on `448676c`. Both presets begin on 2 mm board with `wrap-paper` and default flap settings. Dimensions are in millimetres.

- `rigid-book` starts at 210 × 150 × 55 inside and holds 214 × 154 × 57 Manufacture as the core changes. The seven-piece layout has a rear lining strip beside the tray wrap. The earlier [book test](../../resources/js/lib/dieline/rigidBook.test.ts) covers the separate Packfino example at 200 × 150 × 60.
- `rigid-magnetic` starts at 220 × 160 × 70 inside with magnets enabled. Fresh selections use a measured 30 mm cover turn-in and fixed 224 × 164 × 72 Manufacture dimensions. The legacy seed stores 18 mm.

## Local results

The tests use the picker and editor store to switch between `greyboard-1-5`, `greyboard-2`, `greyboard-2-5` and `greyboard-3`. On every core, drawing parameters remain unchanged when selecting `art-157g`, `art-200g`, `art-custom`, `kraft-120g`, `kraft-custom`, `leatherette`, `linen` or `wrap-paper`. This checks 64 combinations of core and wrap. It does not compare rendered textures.

| Local style | Core mm | Tray board mm | Cover board mm | Combined DXF lines, CUT / FOLD / BLEED |
|---|---:|---:|---:|---:|
| Book | 1.5 | 328 × 268 | 220 × 377 | 215 / 60 / 34 |
| Book | 2 | 328 × 268 | 220 × 377 | 215 / 60 / 34 |
| Book | 2.5 | 328 × 268 | 220 × 377 | 215 / 60 / 34 |
| Book | 3 | 328 × 268 | 220 × 377 | 215 / 60 / 34 |
| Magnetic | 1.5 | 368 × 308 | 230 × 487.5 | 757 / 81 / 58 |
| Magnetic | 2 | 368 × 308 | 230 × 491 | 757 / 81 / 56 |
| Magnetic | 2.5 | 368 × 308 | 230 × 494.5 | 757 / 81 / 64 |
| Magnetic | 3 | 368 × 308 | 230 × 498 | 757 / 81 / 76 |

The 60 DXFs cover eight combined sheets and 52 separate parts. Printable wraps and liners have 3 mm bleed. The Book tray wrap excludes underside glue tabs. Its printed boundary ends 17.5 mm short of the bottom cut edge, or 18 mm on the 3 mm core. Neither greyboard has bleed. The flat tray liner has no score. Combined and separate lengths for CUT, FOLD and BLEED agree within 0.005 mm per layer after four-decimal DXF rounding. Line counts can differ when collinear segments merge. The magnetic checks distinguish the three 15 mm holes from the open 3 or 4 mm flap marks.

For each row the test checks the stationary tray and liner, moving cover and finite 3D bounds when open, halfway and shut. The fresh opening sweeps are 90°. Existing unmarked Book and Magnetic designs retain their 115° and 105° motion respectively. The reference views provide qualitative checks, with exact rendered visual parity still unverified.

Run `npm test -- resources/js/lib/dieline/rigidBookMagneticLocal.test.ts resources/js/lib/dieline/rigidBook360101.test.ts resources/js/lib/dieline/rigidMagnetic361011.test.ts resources/js/lib/dieline/rigidBook.test.ts resources/js/lib/dieline/magnetic.test.ts resources/js/lib/three/assembly.test.ts`. Set `LOCAL_RIGID_COVER_REPORT` to a file path to save the local measurements.
