/** Pacdora 150020 (FEFCO 0429): the sizes its board and width decide, fitted to its DXFs of 30 December 2026. */
/** To the nearest `step`, a half upwards. */
const to = (v: number, step: number) => Math.round(v / step + 1e-6) * step;

/** The rim over an end wall, the width of the lock slots, and how far the lid stands in from the base's ends. */
export function fefco0429Slot(t: number): number {
    if (t < 0.85) return to(2.5 * t, 0.5);
    // Three boards, but the common flutes' bands (E, B, A) share one width each.
    if (t > 1.405 && t <= 2) return 5;
    if (t > 2.44 && t <= 3) return 9;
    if (t > 4.44) return 15;
    return Math.max(3, to(3 * to(t, 0.1), 0.5));
}

/** How far a corner flap reaches along its end wall. */
export const fefco0429Corner = (W: number, D: number) => Math.min(Math.max(10, Math.round(W * 0.4)), Math.floor(Math.min(W / 2, 2 * D) + 1e-6));

/**
 * The thickest board Pacdora draws at a size (ccalMap in its project/knife answer): a thicker one is greyed in its
 * material list, and drawn this thick if it is set all the same.
 */
export function fefco0429Limit(L: number, W: number, D: number): number {
    const narrow = L > 2.5 * W;
    if (L <= 40) return 0.5;
    if (L <= 60) return narrow || (D >= 30 && W > 3 * D) ? 0.5 : 1;
    if (D < 30) return 1.5;
    const small = L <= 160 ? 2 : L <= 210 ? 3 : 5;
    const deep = small < 5 && W <= 3 * D ? small + 1 : small;
    return narrow ? Math.min(W <= 30 ? 3 : 4, deep) : deep;
}

/** The board the box is drawn for. */
export const fefco0429Drawn = (t: number, L: number, W: number, D: number) => Math.min(t, fefco0429Limit(L, W, D));

/** What the manufacture size is over the inside size, and with it (two boards less this) the outside over it. */
export function fefco0429Inside(t: number): number {
    if (t >= 0.95) return Math.floor((4 * t) / 3 + 1e-6);
    return t >= 0.75 && t < 0.85 ? 1 : Math.floor(13 * t + 1e-6) / 10;
}

/** `board` is the material's own thickness; the gaps and rounds follow it even where the rest is drawn thinner. */
export function fefco0429Board(board: number, L: number, W: number, D: number) {
    const t = fefco0429Drawn(board, L, W, D);
    const slot = fefco0429Slot(t);
    /** The gap between a corner flap and the end wall beside it (NX, NY). */
    const steps = Math.min(6, Math.floor((4 * board) / 3 + 1e-6)), own = board <= 0.5 ? 2 : Math.max(3, steps);
    const setback = t < 3 ? Math.min(3, own) : own;
    /** The least setback of an inner wall; over 2 mm also what it has. */
    const insetMin = Math.min(t, 3, Math.max(t < 0.35 ? 0 : 0.5, steps / 2));
    /** The back corner flaps' crease inside the base's ends: the board, on a 0.05 mm grid. */
    const back = to(t, 0.05);
    /** The rounds at the ends of the lid's crease: on the wall (R1) and on the lid's side flap (R2). */
    const root = Math.min(Math.max(0.75, steps / 2), slot - back);
    return {
        t, slot, setback, back, root,
        // Pacdora has 0.85 at 0.85 and 0.9 mm; 0.8, 0.95 and 1 mm have 0.75.
        ear: t > 0.84 && t < 0.92 ? 0.85 : Math.min(Math.max(0.75, 0.75 * steps), 2 * (slot - back)),
        /** The round at the foot of the corner flap's gap (R). */
        relief: Math.min(back, setback / 2),
        /** How much less deep the front wall is than the box. */
        wall: to(t, 0.5),
        /** How far the inner walls stand in from the end walls' sides (SX). */
        inset: t <= 2 ? to(t, 0.1) : insetMin,
        insetMin,
        /** How far the front corner flaps' crease is inside the base's ends. */
        hinge: to(1.5 * t, 0.5),
        /** Beyond the depth of the box, what the doubled end wall's inner side takes with its tabs. */
        reach: t <= 1.5 ? 1.5 : 2,
        /** The slant of a lock tab at either side. */
        slant: to(t, 0.25),
        /** A thin board folds over in one crease, and its slots are three cuts instead of a hole... */
        thin: t < 0.85,
        /** ...that run on into the end wall this far. */
        cutUp: t <= 0.5 ? t : Math.floor(13 * t + 1e-6) / 10,
    };
}

/** How many lock tabs an end wall has. */
export function fefco0429Locks(W: number): number {
    return W < 120 ? 1 : W < 350 ? 2 : 3;
}
