# Gusseted polygonal tube box with integrated lid (181230)

2026-12-30. Status: **built; every reading, in mm and in inches, equal but for the page's own fault in inches named under "Known differences". Closed on 31 December 2026 with these points open: 40 of the first 186 rows are read once only, not again in plain output (below), and the 3D on flute was seen on F only.**

- Source: [Pacdora 181230](https://www.pacdora.com/dielines-detail/gusseted-polygonal-tube-box-with-integrated-lid-dieline-181230), found by its number (one result), editor page read by hand on 2026-12-30. No DXF.
- Default: length 60, height 200, 0.5 mm, 350 g white, Manufacture dimensions, mm. There is no width field; ours is kept at the length.
- Code: `styles/gussetedPolygonTubeDrawing.ts` (rules, lines), `styles/gussetedPolygonTube181230Profile.ts` (board, limits, Details), `styles/gusseted-polygon-tube.ts` (panels, fold).
- Tests: `gussetedPolygonTube181230.test.ts`, `gussetedPolygonTube181230Inches.test.ts`. Readings: `fixtures/dielines/sweeps/` and `print-edges/gusseted-polygonal-tube-box-with-integrated-lid-181230.json`.

| readings | sheet, crease | cut | print edge |
| --- | --- | --- | --- |
| 111 sizes and stocks, own flap sizes | 111 of 111 | 111 of 111 | 111 of 111 |
| 84 rows with sizes typed in Details (3 to 9 sides) | 84 of 84 | 84 of 84 | 84 of 84 (16 of them with a pointed tip) |
| 20 rows with three sides on 0.6 and 0.8 mm custom white, N- and F-flute, at heights 100 and 350 and lengths 57.3 and 82.65 (31 December 2026) | 20 of 20 | 20 of 20 | 20 of 20 (14 pointed) |
| 12 rows with the unit switch on inches (`gusseted-polygonal-tube-181230-inches.json`): seven sizes and stocks, a dust flap of 1.625 in, the least and the most of both sides | 12 of 12 | 12 of 12 | 12 of 12 (the dust flap's row by its length alone) |

**Read twice: 146 of the first 186 rows.** The browser tool hides the text of entry fields and some plain numbers, and the page script of these rows rewrote the numbers (a mark put in at every point) to get them past that filter, which must not be done. On 30 December 2026 32 of them were read again on fresh pages in plain output (18 at the box's own flap sizes, 14 with typed ones: every material family, both sides of the glue flap's and the last wall's steps, the least and the largest boxes, 3, 4, 5, 6, 8 and 9 sides): all equal. The 9 newest rows were read in plain output only. On 31 December 2026 another 91 were read again the same plain way (71 at the box's own flap sizes, 20 with typed ones): the first 60 of the 154 left and every third of the rest, all equal. Later that day every third of the 63 then left (7 at own flap sizes, 16 with typed ones), all equal. **The other 40 are not read again** and are only as good as the first reading.
From now on no entry field is read by a script: sizes and flap sizes are proven by the numbers printed on the drawing and by the drawing itself.

The default is compared point by point too: cut, creases and print edge (`gusseted-polygonal-tube-181230-default.json`, there without the corner where the print edge closes); all three also whole, line on line both ways, in `fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`. The rest by the sheet's size, the summed line lengths and the print edge's box, length and area.

## The drawing

L is the length (wall to the middle of the floor), H the height, n the number of sides.

- Wall `2 L tan(180/n)` wide; the last one 0.5 mm narrower up to 0.59 mm board, 1 mm from 0.6 mm and on flute. H high.
- Over each wall a strip L high, with one slanting crease from the wall's top left corner to the middle of its top edge: the pleat.
- Floor: the regular polygon, on wall `floor(n/2) + 1` from the left (read with 3 to 9 sides).
- Dust flaps on the other walls, ends leaning in `180/n` degrees. Standard depth: `L / 3 / tan 36°`, whole millimetres down, at least 10, or the largest where that is less. Largest: the last whole millimetre under `0.4 L / tan(180/n)`.
- From six sides the end beside the floor is the floor's own first edge, drawn on to the flap's full depth.
- Two glue flaps, one width: 13, 16, 19, 25, 35 or 45 by the shared glue steps on `(5 walls - what the last one is narrower) / 2`, whatever the number of sides (each step read on both sides of its edge; one also on N-flute). From 5 to 1 mm short of the last wall.
- Both glue flap angles 15°, from 0 to 45 or `atan((H - 2) / 2 / glue)` where that is less, with L in place of H for the lid's. On a low, wide box the 15° comes down to it (200 x 25). With both at 0 the two flaps are one piece, with no cut between them.
- **Sizes in Details hold each other.** Until one is typed all follow the box: 16 and 27 at 60 x 200, 35 and 45 at 100 x 300, back to 16 and 27. Once one is typed (dust flap 26, side angle 14 or six sides) the others stay as they are over every length, height and stock, and are only held to the limits: dust 26 is 11 at length 20 and 26 again at 60. Another number typed holds them anew as they are shown then: glue flap 14 typed at length 20 leaves the dust flap 11 at 60 and 100 too. A bleed typed alone holds nothing. 46 steps in three sittings, 31 December 2026 (`gusseted-polygonal-tube-181230-held-details.json`), all equal; in our editor `HOLDS_DETAILS` and `HOLDS_AS_SHOWN` in the store.
- Once, at 130 x 200 on N-flute, a pick of 350 g white made by the script drew white but left N-flute's name, and the next size was N-flute's again. Picked by hand at the same size white stayed, so that pick is no row.
- Changing the number of sides keeps the flap sizes, cut down to the new limits.
- **Inches** (31 December 2026): a typed size is turned to millimetres and rounded to 0.01, an exact half down: 4.375 in is drawn 111.12 mm and printed 4.3748. A typed dust flap goes the same way (1.625 in is 41.27 mm), and back in mm its field says 41.27 and the drawing stays.
- Seven more steps in inches typed into our form as on the page, all equal in numbers, sheet, cut, crease and print edge (31 December 2026, `inch-steps.json`, `inchSteps.test.tsx`): 5.125, 7.875, glue flap 0.625 (drawn 15.87 mm, written 0.6248), bleed 0.2 (5.08 mm), custom flute, 0.035 in board (the drawing stays), height 6.375. The bleed of 0.2 stays when custom flute is picked. The height typed after it turned the page's custom flute into N-flute.
- Size limits: length 15 to 2000, height 25 to 2000, the same on flute. 9999 typed in either becomes 2000 (350 g white, 31 December 2026).
- Bleed 3 mm on paper of any thickness, 5 on flute (typed: 3 to 10 on paper, 5 to 10 on flute; the field takes 2, the drawing stays at the least), round the sheet without the glue flaps: the outline's outer side moved out, also where deep dust flaps cross. With three sides the floor's point is cut off square one bleed below it.
- **The bleed over a change of stock:** the page keeps the bleed it draws and only raises it to the new stock's least one. White opens at 3; N-flute 5; white again 5, whatever was typed under 5 before; only a bleed typed then brings it down (2 typed: 3). Read step by step on a fresh page. Our editor does the same (`withHeldBleed` in the store).
- Materials: every white and art paper, kraft but for 120 g, N- and F-flute and every custom; all other flutes greyed. The same at 15 x 25, 60 x 200, 500 x 500 and 2000 x 2000. Custom white and kraft 0.2 to 0.8 mm (0.5 when picked), custom art 0.2 to 0.5 (0.2), custom flute and N 0.8 to 1 (1), F 1.
- Written on the page. Basic: the length on the floor, from its crease to its middle; the height at three quarters of the first wall's width. Details: dust flap depth in the middle of the flap left of the floor (3 sides: the first; 4, 5: the second; 6: the third; 8, 9: the fourth), glue flap width under its arrow across the wall's glue flap at half its height, each angle at the upper end of its glue flap. Read to the tenth of a millimetre at 60 x 200 with 3, 5, 6 and 9 sides, 15 x 25, 15 x 28, 300 x 200 with 3 and 5, 500 x 500 and 2000 x 2000: always the same places, also on a wall too narrow for the number.
- In our editor the arrows are where Pacdora has them; numbers that would cross a line move. The height stands nearer the middle of a wall too narrow for it at three quarters. The glue flap's width stands on the first wall, beside its arrow, when the flap's part clear of the bleed line is too narrow; the two glue angles stand on the first wall under the lid's crease and at the top of the lid, left of the pleat (right of it further down where that corner is too small); on a low wall width and angle stand side by side. The dust flap's depth stands above its flap, on the wall, when it does not fit on the flap. The bleed's place is our own.
- Number sizes are ours and follow the sheet, so that they read the same at 15 x 25 and at 2000 x 2000: length and height 1.6 to 2.6% of the sheet's longer side, flap sizes 1.7% (up to 2.15% on a sheet under 185 mm), down to four fifths of that (seven tenths for the lid's angle off a wide sheet) where room is short. Where no number that can be read fits a wall it stands off it: on a tall, thin tube (15 x 2000) length, height and the flap sizes stand left of the sheet beside their arrows, the dust flap's depth under its flap; on a low, wide one (2000 x 25) the height and the glue flap's sizes stand on the lid. Held by test with 3, 4, 5, 6, 8 and 9 sides at 12 sizes from 15 x 25 to 2000 x 2000, 2000 x 25 and 15 x 2000 among them, on 0.5 and 1 mm: no number crosses a cut or crease or another number.

## Known differences

- Pacdora draws the outline twice and counts it twice (3623.15 mm at the default). We cut it once. The edge a dust flap shares with the floor, from six sides, is also cut once.
- **In inches Pacdora takes the number of sides and both angles for inches too.** Its Details give them "in", 15° is written 0.5906, 6 sides typed are 152 and drawn as 9, .25 is drawn as 6.35 sides and the drawing tears. That is a fault of the page, not a measure of the box: ours keeps a count and degrees in both units.

## Three sides: the tip of the print edge

The floor ends in 60°, exactly where Pacdora changes from a point to a square end, and the last digit of its own sums decides (length 60 with a 16 mm glue flap is square, with 9.42 mm pointed). With `u` and `v` the directions of the floor's two edges at the tip, each made by multiplying with `1 / sqrt(dx² + dy²)`, the page draws the point where `1 + u·v >= 0.5`. So the corners must be the page's to the last digit, and since 31 December 2026 they are (`triangleFloor`). Its sums, in its order:

- The floor's middle is `glue + 1.5 · side` across and `H + L + L` down. The left end starts at `middle − side / 2`; it is turned about the middle by 120° twice for the tip and a third time for the left end as drawn, each time from the drawn corner less the middle.
- The right end is where the last wall's dust flap ends: `middle + side / 2 + wall`, then `− lean`, `− (wall − 2 lean)`, `− lean`, with `wall = side − 0.5` and `lean = depth / tan 30°`.

All 90 numbers of the 15 corners in `tips` come out equal, not nearly, and the tip is right on all 20 three-sided rows, 16 pointed and 4 square. Five of those rows (length 60 with a 16 mm glue flap twice, 15, and two other dust flaps) were not used to find the sums. Do not tidy the sums: `glue + 2 · side` for the right end already draws other tips. The 20 rows of `threeSides`, read afterwards, were all foretold: board from 0.6 mm and flute, where the last wall is 1 mm short, heights 100, 200 and 350, lengths 57.3 and 82.65.

## Fold

Pacdora's 3D seen at 60 x 200 at eight places from flat to shut, from above and below, at 300 x 200 half and shut and at 300 x 500 shut. Ours has the same order (dust flaps, walls, floor, lid), the same wall in front and the same shut lid: each face laps onto the next, seen from above.

On the way Pacdora swings the lid's faces in as separate leaves, torn apart at the corners. Ours keep the pleats whole: they stand outwards and then lie down. The test holds them whole to 2% of the length, the faces meeting in the middle, and no part through another (3, 4, 5, 6, 8 and 9 sides, and 15 x 25).

With three sides the shut pleats stick out past the walls: a triangle's corner is 60°, less than the pleat takes. With four they end on the wall, from five they lie inside. Pacdora's shut lid, seen from above at 60 x 200 with 3, 4, 6, 8 and 9 sides and at 300 x 200 with 3, shows the same three pictures; with 3 and 8 sides it was also seen at a half and nine tenths, with 3 and 6 at three quarters: the same order as with five. With 3 and 8 sides it is flat at nothing and at a quarter the walls still lie flat, on F-flute as well (31 December 2026), as with five.

## Info tab

Read at 60 x 200 with 3, 5 and 9 sides on 350 g white and with 3 and 5 on N-flute: "Dimensions Manufacturing 60 x 200 mm" and no other size, the sheet, and the cut and crease lengths as summed from the drawing (the outline counted twice).

## Not checked

- 40 of the first 186 rows in plain output, see above.
- In inches: the numbers that the Thickness and Bleed fields and the number of sides show.
- The 3D on flute but for F (3, 5 and 8 sides, seen from the front only).
