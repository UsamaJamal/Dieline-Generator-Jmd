import { fefco0429Limit } from './fefco0429Board';

/** Pacdora 150040 (FEFCO 0421): what its board and width decide, fitted to its drawings of 30 December 2026. */
/** To the nearest `step`, a half upwards. */
const to = (v: number, step: number) => Math.round(v / step + 1e-6) * step;
/** 4t/3 cut down to a millimetre (to a tenth under 1 mm), halved. */
const halfOf = (t: number) => (t < 1 ? Math.floor((40 * t) / 3 - 1e-6) / 20 : Math.floor((4 * t) / 3 + 1e-6) / 2);
const rootOf = (t: number) => (t < 1 ? halfOf(t) : Math.max(halfOf(t), t / 2));

/** What the board alone decides, with the names of Pacdora's Details fields. `board` is the chosen material's, where the size has it drawn thinner. */
export function fefco0421Board(t: number, board = t) {
    const steps = Math.floor((4 * t) / 3 + 1e-6);
    const half = halfOf(t);
    /** How far the corner flaps' crease is inside the base's ends. */
    const hingeInset = to(1.5 * t, 0.5);
    const setback = t <= 0.5 ? 2 : Math.max(3, steps);
    const thin = t < 0.8;
    return {
        /** A thin board folds over the end wall in one crease, and its slots are three cuts instead of a hole... */
        thin,
        /** ...that run on into the end wall this far. */
        cutUp: t <= 0.5 ? t : 2 * half,
        steps, hingeInset, setback,
        /** The band over an end wall, and how far the lock slots reach into the base (SD). */
        rim: thin ? 2 * t : Math.max(2, 2 * t),
        /** How much less deep the end walls and the wall opposite the lid are than the box. */
        wall: to(t, 0.5),
        /** The round in the gap beside a corner flap (R). */
        relief: Math.min(hingeInset, setback / 2),
        /** The gap's slope along the flap (NY). */
        slope: Math.max(t <= 0.5 ? 2 : 3, hingeInset),
        /** The round at either end of the lid's crease (R1). */
        root: board > t ? Math.min(t, rootOf(board)) : rootOf(t),
        /** How far the inner end walls stand in from the end walls' sides (SX). */
        inset: t <= 2 ? to(t, 0.1) : half,
        /** Beyond the depth of the box, what an inner end wall takes with its tabs. */
        reach: t <= 1.5 ? 1.5 : 2,
        /** The slant of a lock tab at either side. */
        slant: Math.max(0.25, to(t, 0.25)),
    };
}

/**
 * The thickest board Pacdora draws at a size (ccalMap in its project/knife answers): as on 150020, but under 30 mm high
 * no flute at all. The lid is as deep as the box, so a height over the length counts as the length.
 */
export function fefco0421Limit(L: number, W: number, D: number): number {
    const depth = Math.min(D, L);
    return depth < 30 ? 0.5 : fefco0429Limit(L, W, depth);
}

/** The board the box is drawn for: no thicker than the size takes. */
export const fefco0421Drawn = (t: number, L: number, W: number, D: number) => Math.min(t, fefco0421Limit(L, W, D));

/** How many lock tabs an end wall has. */
export const fefco0421Locks = (W: number) => (W < 120 ? 1 : W < 350 ? 2 : 3);
