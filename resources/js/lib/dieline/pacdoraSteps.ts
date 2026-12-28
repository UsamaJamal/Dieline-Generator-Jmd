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
