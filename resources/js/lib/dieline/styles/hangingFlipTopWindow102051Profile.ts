import type { BoxParams } from '@/types/design';
import { dims } from './parts';
import { lidFit } from './flipTopFolioDrawing';
import { hangingFlipTopWindowRules, type HangingFlipTopWindowBoard } from './hangingFlipTopWindowDrawing';

/**
 * The thickness Pacdora 102051 sets when one of these stocks is picked (its editor page, 23 December 2026): its
 * four flutes read 1, 1.2, 1.5 and 3 mm, custom corrugated board opens at 1.5 mm, and a custom paper opens at the
 * value its menu showed.
 */
export const HANGING_FLIP_TOP_WINDOW_CALIPER: Record<string, number> = {
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-custom': 1.5,
    // Offered on larger sizes only (28 December 2026).
    'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5,
    'white-custom': 0.5, 'kraft-custom': 0.5, 'art-custom': 0.2,
};

/** To the nearest half millimetre: 0.55, the relief at 0.9 mm, is 0.5 for a shoulder. */
const half = (v: number) => Math.floor(v * 2 + 0.5 + 1e-9) / 2;

/**
 * The allowances a board draws with, read off Pacdora's editor drawing of 102051: at 120 × 20 × 160 mm on its 18 stocks
 * (23 December 2026), E-flute at 1.1 to 2 mm (25 December) and custom corrugated board at 0.8, 0.9, 1, 1.1, 1.5, 1.7,
 * 2.1, 2.3, 2.5, 2.7, 2.9 and 3 mm, C-flute at 3.5, 3.7, 3.9 and 4 mm and A-flute at 5 mm on sizes from 60 × 40 × 60 to
 * 1000 × 400 × 400 (28 December). Exact on every one of them; 4.5 mm was not read.
 *
 * - relief: its radius is half the room a board takes (lidFit, as on 156260): 0.5 below 1.5 mm, 0.55 at 0.9, 1 from
 *   1.5, 1.5 from 2.3, 2 from 3, 2.5 from 3.9, 3 at 5 mm. It cuts a third of that into the wall, to the tenth.
 * - shoulder: half a board in paperboard, the relief's radius to the half millimetre in flute.
 * - neck: 1 mm to 0.57 mm, 1.5 from 0.6 to 1.09 mm, 2.5 from 1.1, 5 from 1.6 (2.5 still at
 *   1.51, 1.55, 1.56, 1.57 and 1.59; 29 December 2026), 8.5 from 3.1 mm (5 still at 3.09).
 * - taper: a dust flap's end leans 1 mm, 2 from 1.51.
 * - bleed: the page's drawing has 3 mm on the stock it opens with (350 g white) and 5 mm on the other 17; every DXF
 *   (0.5 mm) has 3 mm. As on Pacdora 112043: paperboard opens at 3 mm and flute at 5 mm.
 */
export function hangingFlipTopWindowBoard(t: number): HangingFlipTopWindowBoard {
    const flute = t >= 0.8;
    const r = flute ? lidFit(t) / 2 : 0.5;
    const relief = { r, h: Math.round(half(r) / 0.3) / 10 - (r - half(r)) };
    return {
        t, flute, relief,
        shoulder: flute ? half(relief.r) : t / 2,
        neck: t >= 3.1 - 1e-9 ? 8.5 : t >= 1.6 - 1e-9 ? 5 : t >= 1.1 - 1e-9 ? 2.5 : t >= 0.6 - 1e-9 ? 1.5 : 1,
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
