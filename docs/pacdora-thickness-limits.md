# Board thickness limits — match Pacdora

**To:** the developer (or AI assistant) working on the dieline generator
**Subject:** Restrict board thickness per material exactly as Pacdora does

## Problem

Our editor lets the user type any board thickness (values up to 100 mm are accepted). Pacdora restricts
thickness by material. A wrong thickness changes every crease offset, flap and outside size, so the
whole die comes out wrong. Please apply the rules below to every existing box style and to every box
style added from now on. The rules are global: they depend on the material and on which flutes a box
takes, never on one particular box.

All values were read directly on Pacdora (logged-in account) on 2026-12-18 and verified on five
dielines: 100010, 310140, 200010, 150010 and 311050. All values are in millimetres.

## Rule 1 — Each flute has a fixed range (the same on every box)

When the user picks a flute, set the thickness to its default value. The user may then change it, but
only inside the flute's range.

| Flute | Min | Max | Default when picked |
|-------|-----|-----|---------------------|
| N     | 0.8 | 1   | 1   |
| F     | 1   | 1.2 | 1.2 |
| E     | 1.1 | 2   | 1.5 |
| B     | 2.5 | 3   | 3   |
| C     | 3.5 | 4   | 4   |
| BE    | 4   | 5   | 4   |
| A     | 4.5 | 5   | 5   |
| BB    | 5.5 | 6   | 6   |
| BC    | 6   | 7   | 7   |
| AB    | 7   | 8   | 8   |
| AC    | 8   | 9   | 9   |
| AA    | 9   | 9   | 9   |

## Rule 2 — Custom materials

Custom paper depends on the weights the box takes. Read on Pacdora on 2026-12-29; the first version of this page
said 0.2 to 0.8 mm on every box, which was wrong.

| What the box's material list shows | White and kraft | Art |
|---|---|---|
| Everything but 120 g kraft (most boxes) | 0.2–0.8 | 0.2–0.5 |
| 400 g white greyed (160170, 161015, 128030, 187000, 240012, 128021) | 0.2–0.5 | 0.2–0.5 |
| 120 g kraft offered (163030, 120290, 161080) | 0.1–0.8 | 0.1–0.5 |
| 120 g kraft offered and 400 g white greyed (16101202, 220012) | 0.1–0.5 | 0.1–0.5 |
| 120 g kraft offered, 300 g white and heavier greyed (245031) | 0.1–0.4 | 0.1–0.4 |

`paperRange` in `boxStock.ts` works this out from the box's `STOCK` row, so a new box only needs the right row.
Also read: 102622, 189020, 153080 and 310260 give 0.2–0.8. Custom corrugated board runs from 0.8 mm to the box's maximum
(Rule 4).

Picking a custom board always starts it at that board's own thickness, never at the last stock's: white
and kraft 0.5 mm, art 0.2 mm, corrugated 1.5 mm. Read again on 114090 on 2026-12-28: 350g kraft (0.46) to
custom kraft moves the sheet from 479.92 to 480 mm (0.5), 210g white to custom white gives 480 (0.5), custom
art 479.4 (0.2). `pickedThickness` in `resources/js/lib/three/materials.ts` does this for every box; a style
with a measured start of its own (`catalogueCaliper`) keeps it. Where the box takes less than 1.5 mm and no
start was measured, custom corrugated starts at the box's maximum.

## Rule 3 — Fixed stock is locked

Fixed weights have exactly one thickness, and the thickness input is disabled (read-only):

- White paperboard: 210g = 0.27, 250g = 0.35, 300g = 0.42, 350g = 0.5, 400g = 0.55
- Kraft paperboard: 120g = 0.14, 190g = 0.26, 250g = 0.33, 350g = 0.46
- Art paper: 200g = 0.2, 350g = 0.32

## Rule 4 — Each box has a maximum thickness, worked out from the flutes it takes

Every box style allows a list of flutes; the others are shown greyed out. The box's maximum is:

- the **max** of the thickest flute the box allows,
- **unless** that value reaches the **min** of the next (not allowed) flute; then it is the **min** of the
  thickest allowed flute.

| Box allows flutes up to | Box maximum |
|-------------------------|-------------|
| N only                  | 0.8 |
| F                       | 1   |
| E                       | 2   |
| B                       | 3   |
| BE                      | 4   |
| A                       | 5   |

The default a flute opens with is capped as well: on a box that takes flutes up to F it opens at 1 mm, not 1.2
(114090, read 2026-12-29: F 1–1, custom corrugated 0.8–1), and on one that takes N only at 0.8 mm (15130001, read the same
day: 0.8–0.8). `pickedThickness` does this for every box, whatever default a style's own table holds.

Every flute's own max is also capped at the box maximum. For example, on a box that takes flutes up
to BE, the BE-flute range is 4–4. Custom corrugated board on that box is 0.8–4.

Observed on Pacdora: 100010 (up to B) → custom corrugated 0.8–3; 310140 (up to BE) → 0.8–4, BE 4–4;
150010 (up to A) → 0.8–5; 311050 (N and F) → F 1–1; 200010 (up to AA) → 0.8–9.

## Where this lives in our code

- `resources/js/lib/three/boxStock.ts`: `FLUTE_RANGE`, `PAPER_RANGE`, `CUSTOM_FLUTE_MIN`,
  `boxMaxThickness(params)`. The flutes a box allows are its `STOCK` entry.
- `resources/js/lib/three/materials.ts`: `thicknessRange(params, material)` and `clampThickness(...)`.
- `resources/js/components/editor/BoxSettings.tsx`: the Thickness field uses the range as min/max,
  clamps the typed value and is disabled for fixed stock.
- `database/migrations/2026_12_18_190000_flute_thickness_like_pacdora.php`: flute defaults N 1,
  F 1.2, BE 4 (previously 0.8, 0.9, 4.5).

## For every new box style

1. Read its material menu on Pacdora at its default size and at 40, 41, 60, 61, 161, 210 and 211 mm of length, and once
   with a width under 80 mm and once with a low height.
2. Add it to `RULES` in `boardRange.ts` with the steps that fit, its readings to `flutes-by-size.json`, and its paper
   list to `STOCK` in `boxStock.ts`. A folding box in neither follows the steps of most boxes by itself; one in `STOCK`
   alone makes `flutesBySize.test.ts` fail until it is read.
3. Do not hard-code thickness limits per box.

## Catalogue presets checked on 22 December 2026

The following Manufacture inputs have their own menu rules. These apply to fresh
presets in mm with the original flap settings. Existing designs keep their earlier
material choices. The [picker tests](../resources/js/lib/dieline/stockAvailability20261222.test.ts)
check availability separately from the [DXF comparisons](material-checks-2026-12-21.md).

| Template | Entered size (mm) | Corrugated choices at this size |
| --- | --- | --- |
| 10001029 Body Lotion | 60 × 45 × 120 | N, F, E and custom through 1.5 mm |
| 128022 Gift Sleeve | 200.6 × 110.6 × 51 | N through BE and custom through 4 mm |
| 120100 Four Corner | 180 × 120 × 50 | N through BE and custom through 4 mm |
| 120036 Self Lock | 200 × 150 × 50 | N through BE and custom through 4 mm |
| 151011 Five Panel Folder | 400 × 120 × 80 | N through BE and custom through 4 mm |
| 310260 Divider | 52 × 52 × 150 | N through A and custom through 5 mm |
| 310190 Folding Insert | 302 × 202 × 52 | N through AAA and custom through 15 mm |
| 201010 Half Slotted | 300 × 200 × 150 | N, F, E, B and custom |
| 200010 Regular Slotted | 300 × 200 × 150 | N through A, BB, BC, AB, AC, AA, BCB and custom |

For 200010 the editor showed BCB as selectable. The local BCB sample uses the
library’s 11 mm caliper. Its actual Pacdora thickness and geometry still need
confirmation, as do the other pending grades in the comparison register.

## The flutes follow the size (31 December 2026)

On Pacdora the length, width and height decide which flutes are on. The rule is in
`resources/js/lib/dieline/boardRange.ts` (`foldingBoardTop`), one for all boxes, with a short table of steps:

- **Length.** Most boxes: none up to 40 mm, F past 40, B past 60, C and BE past 160, A past 210. Some start at those
  sizes themselves (105014, 109020, 152020, 151070, 151110, 10201104). 102010, 100242 and 112910 take E from 31 mm.
  100025 and 16001002 have steps of their own.
- **Width.** B at most up to 80 mm (30 mm on 100025, 102051 and 156000), and A only from two fifths of the length.
- **Height.** Lower than a third of the width: one flute less, unless the length allows A. On 16001002 low is lower than
  the width itself (0.75 was low, 1.09 was not; 1 is a guess), and past 200 mm the height no longer matters.
- 161080, 161130, 246060 and 114090 offer N and F at every size read; 160170, 16101202, 128021 and 245031 no flute.
- Where no flute is on, 400 g white is greyed too.

A size edit that greys the flute in use changes it to the last one whose whole range fits (read on 102010, and on the
boxes in `stock-after-resize.json`; assumed on the others), or to 350 g white where no flute is on. Custom papers stay.

Readings: `resources/js/fixtures/dielines/flutes-by-size.json`, checked by `lib/three/flutesBySize.test.ts`.

Not checked: 150022 (its page on Pacdora does not open), 160161 at 40 mm and below, 114090 higher than 35 mm, 103090
below 100 mm, and every style in `DEFAULT_SIZE_ONLY` of that test, which keeps one list at every size.

## Rigid boxes: a thickness and nothing else

`thicknessOnly` (`lib/dieline/rigidFields.ts`): the panel shows only "Custom thickness", 0.5 mm up to a top that follows
the size (`rigidBoardRange`), as Pacdora does. A new rigid style gets this by itself; the older ones that need their own
fields are listed in `OWN_FIELDS`. Readings: `rigid-board-range-by-size.json`.
