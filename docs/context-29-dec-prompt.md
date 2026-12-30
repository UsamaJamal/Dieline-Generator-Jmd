# Context prompt: work of 28 and 29 December 2026

Copy everything below the line into a new Claude Code chat on the other computer, opened in the `Dieline-Generator-Jmd` folder. Run `git pull` there first.

---

You are continuing my work on this repo from another computer. You have no memory of the last two days, so this message is the context. Reply in Roman Urdu with technical words in English, and keep it short.

First read these, then tell me in five lines what you understood. Do not change anything yet.

1. `AGENTS.md`
2. `docs/new-dieline-prompt.md`: how a new box is built, checked and reported. Its rules on Pacdora, the database, Docker and pushing apply here too.
3. `docs/pacdora-reverse-engineering/range-check.md`: every size and thickness we read, and what is still off.
4. `docs/pacdora-thickness-limits.md`

If you have a memory folder, save the section "Mistakes we fixed" to it.

## What was done

Ten boxes were built and matched to Pacdora. Each has a doc in `docs/pacdora-reverse-engineering/` that ends with what was not checked.

| Pacdora | Style | Slug |
|---|---|---|
| 16101202 | `sweet-lid-base` | `sweet-box-with-lid` |
| 114090 | `tear-open` | `tuck-end-box-variations-tear-open` |
| 10001001 | `square-box` | `square-box` |
| 36018004 | `rigid-jewelry-gift` | `jewelry-gift-box` |
| 360110 | `rigid-flip-magnetic` | `flip-top-magnetic-gift-box-360110` |
| 360011 | `rigid-lined-lid` | `custom-dimensions-box-with-lid-luxury-box` |
| 163030 | `platform-lid-base` | `gift-box-with-lid` |
| 120260 | `ribbon-tray` | `custom-dimensions-tray-boxes-ribbon-holes` |
| 110081 | `heart-lock` | `custom-dimensions-tuck-end-box-variations-heart-shaped` |
| 105110 | `front-open` | `custom-dimensions-tuck-end-boxes-front-open` |

Three older boxes were corrected for custom thickness: 103010, 114070 and 150022. 160170 was checked and needed no change.

## Mistakes we fixed, do not repeat them

**1. Custom thickness gave the wrong overall size.**
The presets matched, the values between them did not. 114090 at 0.8 mm showed 481 where Pacdora has 480.6. Cause: the rule was found from the presets only, or a value was rounded to whole mm.
Do: on every new box read custom white at 0.2, 0.25, 0.3, 0.34, 0.45, 0.6 and 0.8 mm, and custom corrugated at 0.8 and 0.9 mm. Add the readings to `reference/custom-thickness.json`; `customThickness.test.ts` checks them.

**2. 0.8 mm was treated as corrugated.**
Up to and including 0.8 mm Pacdora draws the paper shape, in custom corrugated too. The flute shape starts above it. At 0.8 mm only the bleed tells them apart: 3 mm for paper, 5 mm for corrugated.
Do: use `foldsAsFlute` and `bleedFor` from `boardKind.ts`. Never write your own `t < 0.8` in a style.

**3. The range of custom thickness was the same on every box.**
16101202 showed 0.2 to 0.8 where Pacdora allows 0.1 to 0.5. The range follows the weights the box takes:
- it starts at 0.1 mm where 120 g kraft can be chosen, else at 0.2
- it ends at 0.8 mm, at 0.5 where 400 g white is greyed, at 0.4 where 300 g is greyed too
- art paper never goes above 0.5
Do: read 120 g kraft, 300 g and 400 g white on every new box and fill in `STOCK` in `boxStock.ts`. `paperRange` works out the rest.

**4. A flute opened thicker than the box allows.**
F flute opened at 1.2 mm on a box whose limit is 1 mm. Where F is the thickest flute it is 1 mm, and where N is the only flute it is 0.8 mm.
Do: read the range text under "Custom thickness" for N, F and custom corrugated. `pickedThickness` limits the opening value; do not write 1.2 into a box's own table.

**5. A custom board kept the thickness of the board picked before it.**
On Pacdora custom white and kraft open at 0.5 mm, art at 0.2 and corrugated at 1.5, each inside the box's range.

**6. A box was called matched after one size only.**
Do: the range check, about 20 sizes, before saying done. If the default matches and other sizes are 0.1 to 0.5 mm off, look for rounding first (0.05, 0.1 or 0.5 mm steps), then for a cap.

**7. The flute list was fixed.**
On several boxes Pacdora offers more flutes as the box grows. Read the list at a small, the default and a large size. The list is only fresh after the pointer has moved onto "Corrugated Board".

**8. The bleed was wrong in flute.**
114070 had 3 mm where Pacdora has 5. Read the bleed once in paper and once in N flute. Read paper after a page reload, because Pacdora keeps the 5 mm after a flute was chosen.

**9. A reading was taken too early.**
Pacdora redraws 1 to 4 seconds after a thickness is typed, sometimes later, and shows the old number until then. 10001001 at 0.3 mm looked like 205 and is really 205.1. If a number did not change, wait and read it again.

**10. A sweep changed the material without telling.**
Below a flute's smallest size Pacdora switches to 350 g white and stays there. Check the material name at every size.

**11. An overall arrow was missing or too many.**
Draw it only where Pacdora does. 105110, 128150 and most rigid boxes have none.

**12. The names above the sheets of rigid boxes were too small.**
They now run over up to three lines, in `components/editor/sheetLabelText.ts`. For a new rigid box only fill in `sheetLabels`.

**13. A shared rule was changed for one box.**
`tuck-ends.ts` serves 103010 and 10001001. `rigid-magnetic-gift.ts` also gives its trays to 36018004, 360011, 360110, 361010 and 362010. After a change there run the tests of all of them.

## Still open

- 105110: tall boxes with a steep top are up to 0.5 mm off.
- 163030: cut length within 0.8 mm, three corner radii are guesses.
- 110081: dust flaps in B and C flute are not exact.
- Older boxes, those not in the tables of `range-check.md`, were never read in custom thickness.
- Sizes in inches were not swept.

## Things to know about the repo

- After a pull run `docker exec dieline_app php artisan migrate --force`. Look at the pending list first with `migrate:status`.
- If the editor stays blank with "Failed to resolve import", a developer has left a file out of a commit. Pull again first, then tell me; do not delete the import yourself.
- These tests failed before our work: 10 in `styles.test.ts`, 2 in `dielineAnnotations.test.ts`, `sets and clears faceColors` in `useEditorStore.test.ts`, and other developers' tests for 112031, 102052, 36101111 and 362030. A failure in your own box is yours.
- New boxes go into the same shared lists as other developers' boxes. After a merge check that both are still there.

## How I want you to work

- Default size first, then materials, then thickness, then the range check.
- Compare the written label to the last digit, for every piece on its own.
- Say "not checked" where you did not check.
- No commit and no push until I say so.
