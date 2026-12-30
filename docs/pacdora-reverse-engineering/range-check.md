# Range check: 15 boxes at many sizes

Hassan, read 2026-12-24 to 2026-12-28 on Pacdora's own drawing (signed in, Manufacture dimensions).
A box that matches at its default size can still be wrong at others. Here length, width and height were swept, and the sheet size, cut length and crease length compared by script.

- Tolerance: sheet 0.045 mm, cut 0.15 mm, crease 0.05 mm.
- Readings: `resources/js/lib/dieline/reference/range/<id>.json`. None of them comes from our generator.
- Tests: `<name><id>.range.test.ts`, one test per size, helper `rangeCheck.ts`.
- Sizes that do not match are listed under `known` in the readings, with how far off they are. Such a test only says that it has not become worse. **A box with known sizes is not fully matched.**
- Lines that Pacdora draws twice are taken off once, from the default size (`drawnTwice`, `locks`).
- Each sweep is in one board only (`params` in the readings). Flap settings were left at their defaults.

| Pacdora | Style | Sizes | Match | What is left |
|---|---|---|---|---|
| 160170 | four-fold-lid-base | 44 | 44 | |
| 114070 | triangle-twist | 44 | 44 | |
| 116730 | gusset-auto-lock | 40 | 40 | |
| 362010 | rigid-jewelry-drawer | 34 | 34 | |
| 150022 | folding-display | 31 | 31 | |
| 161130 | auto-lock-lid | 26 | 26 | |
| 160161 | finger-lid-base | 20 | 20 | |
| 112046 | gift-box-with-window | 19 | 19 | |
| 151110 | one-piece-folder | 29 | 28 | cut 0.18 mm at 400 × 300 × 260 |
| 103010 | snap-back-open | 76 | 72 | cut 0.9 mm at 20 to 22 mm wide, 2.7 mm at 60 × 30 |
| 103090 | tuck-back-open | 64 | 41 | cut 0.2 to 0.3 mm on most long boxes with two lock tabs (1.2 mm at 650); 3 mm at 400 and 360 × 100; 2 mm at 200 × 139 × 200 |
| 128150 | gift-drawer-insert | 32 | 26 | drawers narrower than 64 mm: cut 2.6 to 21.5 mm |
| 128021 | book-sleeve | 37 | 13 | cut up to 13.5 mm (0.18 %) on low boxes, 1 to 4 mm at 160 to 190 mm long, where the crease is 1 mm off as well |
| 361010 | rigid-jewelry | 40 | 29 | from 73 mm high Pacdora covers the tray with two sheets of paper; here it stays one |

Sheet sizes match everywhere except on the tall 361010.

## Limits on Pacdora

- 103010: width ≤ length, height ≥ 40.6 mm.
- 103090: length ≥ 102, width ≥ 82, height ≥ 42 mm.
- 128150: length − 50 ≤ width ≤ length, height ≥ 20.6 mm.
- 150022: height ≤ length. 361010: height ≥ 25 mm.
- 160161 and 151110 change to a thinner board by themselves on very small boxes.
- 161130: on lids longer than about 100 mm the corner flaps overlap the end flaps, there as here.

These limits are readings. Not all of them are enforced in the editor.

## Bleed and flutes

- Bleed is 3 mm round paper and 5 mm round every flute, N included, on 114070, 103090 and 128150. 151110 and 160161 are at 5 mm.
- After a flute was chosen, Pacdora keeps 5 mm when a paper is chosen next. That is left out here: the board decides.
- **The flutes on offer grow with the box.** Only 114070 was read for this: up to 40 mm none (and no 400 g white), 60 mm N and F, 160 mm up to B, 210 mm up to BE, above that up to A. Its height has no effect. `twistStock` in `boxStock.ts` follows it. The other boxes still have one fixed list for every size.
- Pacdora's flute menu is drawn anew only when the pointer moves onto "Corrugated Board". Read after a size change without that, it is the old list.

## Not checked

Sizes in inches, sizes in other boards than the swept one, Details values away from their defaults, and 3D folding at the swept sizes.
