# Full-covered insert 310270

On 22 December 2026 the [public editor](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-full-covered-dieline-310270) opened the `custom-dimensions-inserts-dividers-full-covered` template in Manufacture mode at 302 × 202 × 62 mm, E-flute 1.5 mm. The [catalogue](../pacdora-catalogue-2026-12-21.csv) identifies model 2513 and material 5. The local base commit was `448676c`. No details or flap settings were changed. The [fixture](../../resources/js/lib/dieline/reference/insert-covered-310270-editor.json) contains the visible editor paths, 27 faces, 30 score segments and the sheet dimensions. The bleed path has a 5 mm shift on each axis.

The [stock comparison](insert-covered-310270-stocks.md) lists the editor measurements and the archived C-flute DXF. Unmarked saved drawings, changed sizes and unmeasured settings retain their earlier geometry and fold order. Four unmarked drawings at 0.14, 0.5, 1.5 and 2 mm had identical hashes before and after the change.

The 542.5 × 528 mm knife and crease geometry already agreed. The old DXF omitted the 5 mm bleed. On each of the four wings the 4 × 40 mm slot opens at a score. The measured profile now uses an open notch, two distinct scored lengths and an exposed cut between them. Both joined sides of all 30 crease segments suppress the flute texture.

The [tests](../../resources/js/lib/dieline/insertCovered310270Editor.test.ts) use an independent SVG reader and DXF serializer. The 0.02 mm bidirectional tolerance allows for drawing precision and offset rounding. The largest sampled deviation rounded up to 0.000001 mm for cuts and creases and 0.001078 mm for bleed. Switching to White 350 and back restores the measured E-flute profile.

## Local folding

The old closure let the two end walls pass through the closed covers by up to 26.8 mm. The new local sequence swings the folded-back end walls inside, lowers the strip ends as the tabs approach their slots and levels the strips to seat the tabs. The four tab tips project 1.5 mm past the slot plane at closure. A 1,001-position local sweep checked both ends of every hinge, the two corners of each tab tip through the corresponding slot and surface crossings with a 0.01 mm plane tolerance and 0.025 mm inside margin.

This test models panel surfaces. Material compression during insertion and full board thickness clearance still require physical review. No matched-camera animation, timing or texture comparison was available.

Run `npm test -- --maxWorkers=1 insertCovered310270Editor.test.ts insertCoveredPacdora.test.ts` for the measured and prior profiles.
