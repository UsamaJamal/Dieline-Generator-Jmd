import type { BoxParams } from '@/types/design';
import { dims } from './parts';
import { hangingFlipTopWindowRules, type HangingFlipTopWindowBoard } from './hangingFlipTopWindowDrawing';

/**
 * The thickness Pacdora 102051 sets when one of these stocks is picked (its editor page, 23 December 2026): its
 * four flutes read 1, 1.2, 1.5 and 3 mm, custom corrugated board opens at 1.5 mm, and a custom paper opens at the
 * value its menu showed.
 */
export const HANGING_FLIP_TOP_WINDOW_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-custom': 1.5,
    'white-custom': 0.5, 'kraft-custom': 0.5, 'art-custom': 0.2,
};

/**
 * The allowances a board draws with, read off Pacdora's editor drawing of 102051 at 120 × 20 × 160 mm on its 18
 * stocks (14 calipers: 0.2, 0.26, 0.27, 0.32, 0.33, 0.35, 0.42, 0.46, 0.5 and 0.55 mm paperboard, N 1, F 1.2,
 * E 1.5 and B 3 mm flute; custom corrugated board at 1.5 mm draws as E). Between those calipers each is the same
 * step, not a reading.
 *
 * - relief: 0.5 mm round cutting 0.2 into the wall up to F flute, 1 and 0.3 at E, 2 and 0.7 at B.
 * - shoulder: half a board in paperboard, the relief's radius in flute (0.5, 0.5, 1, 2).
 * - neck: 1 mm in paperboard, 1.5 at N, 2.5 at F and E, 5 at B.
 * - taper: a dust flap's end leans 1 mm, 2 at B.
 * - E-flute at its own other calipers (400 × 100 × 160, 25 December 2026; 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.9 and
 *   2 mm): the relief is the small one up to 1.4 and E's from 1.5 to 2; the neck is 2.5 from 1.1 to 1.5 and 5 from
 *   1.6; the taper is 1 up to 1.5 and 2 from 1.6. So the steps stand at 1.5 (relief), above 1 and above 1.5 (neck)
 *   and above 1.5 (taper); between 1 and 1.1, 1.4 and 1.5, 1.5 and 1.6, and from 2 to 3 nothing was read.
 * - bleed: the page's drawing has 3 mm on the stock it opens with (350 g white) and 5 mm on the other 17; every DXF
 *   (0.5 mm) has 3 mm. As on Pacdora 112043: paperboard opens at 3 mm and flute at 5 mm.
 */
export function hangingFlipTopWindowBoard(t: number): HangingFlipTopWindowBoard {
    const flute = t >= 0.8;
    const relief = t > 2 ? { r: 2, h: 0.7 } : t >= 1.5 - 1e-9 ? { r: 1, h: 0.3 } : { r: 0.5, h: 0.2 };
    return {
        t, flute, relief,
        shoulder: flute ? relief.r : t / 2,
        neck: t > 1.5 + 1e-9 ? 5 : t > 1 + 1e-9 ? 2.5 : t >= 1 ? 1.5 : 1,
        taper: t > 1.5 + 1e-9 ? 2 : 1,
        bleedMm: flute ? 5 : 3,
    };
}

export function hangingFlipTopWindow102051Board(p: BoxParams): HangingFlipTopWindowBoard {
    return hangingFlipTopWindowBoard(dims(p).t);
}

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel for 102051 at the default size on its 18 stocks (23 December 2026). The inside is the
 * Manufacture size less `room` (1.2 boards: to 0.1 mm in paperboard, to the millimetre in flute), and two boards more
 * off the height. The outside is the inside plus two boards on the length, four on the width (the cover and its
 * lining lie on the front) and five on the height.
 */
export function hangingFlipTopWindow102051Sizes(L: number, W: number, H: number, t: number) {
    const room = t >= 0.8 ? Math.round(1.2 * t + 1e-9) : Math.round(12 * t + 1e-9) / 10;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    const inner = [L - room, W - room, H - room - 2 * t];
    return {
        inner: size(inner[0], inner[1], inner[2]),
        knife: size(L, W, H),
        outer: size(inner[0] + 2 * t, inner[1] + 4 * t, inner[2] + 5 * t),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}

/** The size the box is drawn at, its board and every rule's value. */
export function hangingFlipTopWindow102051Details(p: BoxParams) {
    const { L, W, D, t } = dims(p);
    const board = hangingFlipTopWindow102051Board(p);
    return { L, W, H: D, t, board, rules: hangingFlipTopWindowRules(L, W, D, board) };
}
