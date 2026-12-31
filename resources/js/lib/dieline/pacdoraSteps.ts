/**
 * Sizes that Pacdora steps with the box instead of scaling them, the same on every template they were read on
 * (range check of 2026-12-24: 103010, 103090, 114070 and 116730; docs/pacdora-reverse-engineering/range-check.md).
 */

/** Width of a glue flap by what the walls go round, length + width, in mm. */
export function glueStep(around: number): number {
    if (around <= 125) return 13;
    if (around <= 250) return 16;
    if (around <= 300) return 19;
    if (around <= 350) return 25;
    return around <= 400 ? 35 : 45;
}

/** How far from a wall's corner the 45° crease of an auto lock bottom starts (BX2), by the width. */
export const diagonalStep = (W: number) => (W < 60 ? 6 : W < 100 ? 8 : W < 150 ? 10 : W < 200 ? 12 : 15);

/** How far an auto lock bottom's glue tab stays in from the wall's edge (BX1). */
export const insetStep = (W: number) => (W < 40 ? 0.5 : W < 100 ? 2 : 3);

/** How far a lid's tuck goes in, by the length of the lid. */
export const tuckStep = (L: number) => (L < 98 ? 13 : L < 130 ? 15 : L < 180 ? 20 : 25);

/** The same on the octagon box (113010), read at sides of 42, 49, 55, 61, 70, 120.6 and 150 mm. */
export const octagonTuck = (side: number) => (side < 60 ? 11 : tuckStep(side));
/** How far the crease of its tuck stops short of the lid's corners. */
export const octagonLock = (side: number) => (side < 65 ? 6 : side < 130 ? 8 : 11);

/** The presentation folder's glue flaps (246060) by the width of a cover: read at 90, 120, 150, 180, 200, 228.6, 280 and 400 mm, the limits lie in between. */
export const folderGlueStep = (L: number) => (L < 100 ? 12 : L < 135 ? 16 : L < 165 ? 18 : L < 215 ? 20 : 30);

/** How far a snap lock bottom's notched flap goes past the middle, by the width. */
export function snapNotch(W: number): number {
    if (W < 33) return Math.round(W / 2) / 2;
    return Math.min(22, Math.floor(4 + W / 5));
}

/** How many tongues a snap lock bottom has: one more each time the box gets longer for its width (read either side of 2.2, 3.75 and 6). */
export const snapTongues = (L: number, W: number) => (L / W < 2.2 ? 1 : L / W < 3.75 ? 2 : L / W < 6 ? 3 : 4);

/** What is left beside the notch of a snap lock bottom: half the width, a third of the length at most, to half a millimetre. */
export const snapShoulder = (L: number, W: number) => Math.round(2 * (Math.min(W / 2, L / 3) - 0.5)) / 2;

/** The corner radius of a snap lock bottom, by its depth past the middle. */
export const snapRadius = (notch: number) => Math.round(notch / 4 + 1e-6);

/** The longest a lock tab or a catch gets, by the length of the box. */
export const longStep = (L: number) => (L < 250 ? 25 : L < 400 ? 30 : L < 500 ? 35 : L < 600 ? 40 : 45);

/** The tuck of the lock flip top box (152020), read at lengths of 80, 110, 151.6, 200, 250 and 450 mm: longer than other boxes' on long lids. */
export const lockTuckStep = (L: number) => (L < 130 ? tuckStep(L) : L < 180 ? 25 : 30);

/** How far the notched flap of the cake box's bottom (11229001) goes past the middle: read at widths of 75, 90, 100, 110, 130, 150, 200 and 350 mm. */
export const cakeNotch = (W: number) => (W > 110 ? W / 5 : snapNotch(W));
/**
 * And how high its handle is. Past 130 mm it stops growing. The hundredths are the rounding at its top corners, which
 * steps with the board: seen in all its grades and at 2 mm, where between them it steps is a guess.
 */
export const cakeHandle = (W: number, t = 0.5) => Math.min(W / 2 + (W < 80 ? 0.058 : 0.037), 74.168) + 0.0368 * ((t < 0.5 ? 0 : t < 1.35 ? 1 : t < 2.5 ? 2 : Math.round(t)) - 1);
/** How much narrower than the wall across from it that box's wall at the glue joint is: in all its grades, and between 0.55 and 0.6 mm. */
export const cakeJoint = (t: number) => (t < 0.575 ? 0.5 : t < 4.5 ? 1 : 1.5);
