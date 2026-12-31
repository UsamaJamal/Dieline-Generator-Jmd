import { round } from '../geometry';

/** The outer size: this much longer than the tray, and this much and two boards wider and higher (mm). */
const OUTER = { length: 13, side: 2.5 };

/** Pacdora 361030's Info panel, read in boards of 0.5 to 4 mm. The size typed is the tray's own (`knife`). */
export function bookHandle361030Info(L: number, W: number, H: number, t: number) {
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return { inner: size(L - 2 * t, W - 2 * t, H - t), knife: size(L, W, H), outer: size(L + OUTER.length, W + OUTER.side + 2 * t, H + OUTER.side + 2 * t), foldOffset: 0 };
}
