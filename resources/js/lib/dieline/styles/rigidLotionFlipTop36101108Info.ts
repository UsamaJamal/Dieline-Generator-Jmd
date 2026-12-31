import { round } from '../geometry';

/** The paper on the floor (mm): the inner height is measured from it. */
const FLOOR_PAPER = 0.15;
/**
 * The outer size: the cover is 6 mm longer than the tray, or two boards where they are more (read as Outer on 3, 3.1, 3.5, 4 and 5 mm:
 * 6.3, 6.5, 7.3, 8.3 and 10.3 longer, 31 December 2026), and its paper 0.3; this much and two boards wider and higher (mm).
 */
const OUTER = { length: 6, paper: 0.3, width: 1.3, depth: 1.45 };

/** Pacdora 36101108's Info panel. The size typed is the tray's own (`knife`). */
export function lotionFlipTop36101108Info(L: number, W: number, H: number, t: number) {
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return { inner: size(L - 2 * t, W - 2 * t, H - t - FLOOR_PAPER), knife: size(L, W, H), outer: size(L + Math.max(OUTER.length, 2 * t) + OUTER.paper, W + OUTER.width + 2 * t, H + OUTER.depth + 2 * t), foldOffset: 0 };
}
