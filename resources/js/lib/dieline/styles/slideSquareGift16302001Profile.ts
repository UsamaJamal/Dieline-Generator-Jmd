import type { BoxParams } from '@/types/design';
import { dims } from './parts';

/**
 * The thickness Pacdora 16302001 sets when a custom paper is picked, as its menu showed it (23 December 2026):
 * white and kraft 0.5 mm, art paper 0.2 mm. Every weighed paper draws at its own thickness.
 */
export const SLIDE_SQUARE_GIFT_CALIPER: Record<string, number> = { 'white-custom': .5, 'kraft-custom': .5, 'art-custom': .2 };

/** Pacdora's own size limits for 16302001: the box is square, and its height is from its length to twice that. */
export const SLIDE_SQUARE_GIFT_HEIGHT = { least: 1, most: 2 };

/**
 * The size the sheet is drawn at. Pacdora draws a width that is not the length as the length, and never a height
 * below the length or above twice it: 150 x 70 x 90 typed stays 150 x 150 x 150 on its page, 150 x 150 x 165 is
 * drawn, and a length of 70 set on that brings the height down to 140.
 */
export function slideSquareGift16302001Size(p: BoxParams): { L: number; H: number; t: number } {
    const { L, D, t } = dims(p);
    return { L, H: Math.min(SLIDE_SQUARE_GIFT_HEIGHT.most * L, Math.max(SLIDE_SQUARE_GIFT_HEIGHT.least * L, D)), t };
}

/** What a typed size breaks of those limits, as a message for the customer; empty when it is drawn as typed. */
export function slideSquareGift16302001Limits(p: BoxParams): string[] {
    const { L, W, D } = dims(p), near = 0.005;
    const out: string[] = [];
    if (Math.abs(W - L) > near) out.push('This box is square: the width must equal the length.');
    if (D < SLIDE_SQUARE_GIFT_HEIGHT.least * L - near || D > SLIDE_SQUARE_GIFT_HEIGHT.most * L + near) out.push('For this box the height must be between the length and twice the length.');
    return out;
}

/**
 * Pacdora's Info panel for 16302001 gives a design area, a cut length and a crease length, and no inside or outside
 * size. The Manufacture size is the scalloped piece's: its floor, and its wall with its petal. No fold line is moved
 * for the board.
 */
export function slideSquareGift16302001Sizes(L: number, H: number) {
    const size = { length: round2(L), width: round2(L), depth: round2(H) };
    return { inner: size, knife: size, outer: size, foldOffset: 0 };
}
const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;
