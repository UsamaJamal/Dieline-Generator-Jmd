/**
 * The allowances of Pacdora 36010101 (square magnetic gift box: a V-grooved tray in a wrap, and a book cover), read
 * through its editor's knife data on 2026-12-30: 127 sizes and boards (fixtures/dielines/knife-36010101.json). Its open
 * sibling 36010102 goes by the same ones (fixtures/dielines/knife-36010102.json). All
 * lengths are millimetres. The seven sheets are drawn by rigidBook360101.ts.
 */

/** Without the last digits an inch size leaves. */
export const squareBookMm = (value: number) => Math.round(value * 1e4) / 1e4;
const whole = (value: number) => Math.floor(value + 1e-4);
/** To the nearest whole, a tie up. */
const near = (value: number) => Math.floor(value + 0.5 + 1e-4);

/** What the board alone moves: read at every 0.1 mm from 0.5 to 5. */
export function squareBookBoard(board: number) {
    const radius = Math.min(1.5, Math.max(0.5, board - 1));
    const tenth = Math.abs(board * 10 - Math.round(board * 10)) < 1e-3;
    // A board between two tenths is not rounded: 0.45 over at 1.75 mm and 0.5 at 2.75 (the files of 2026-12-29).
    const between = board + (board < 2 ? 0.45 : 0.5);
    const rim = tenth ? Number((board + 0.7 - 0.25).toFixed(1)) : between;
    return {
        /** The strip over the board's edge: 0.45 more, to a tenth, in binary numbers as Pacdora adds them. */
        rim,
        /** 36010102's rear strip goes on down inside the wall: its rim is wider by the board, 1.5 at most, and 0.5 over; 0.4 up to 0.8 mm and at 1.2 and 1.3. */
        liningRim: board + Math.min(board, 1.5) + (board < 0.85 || (board > 1.15 && board < 1.35) ? 0.4 : 0.5),
        /** The cover's is the same, but a full 0.5 at a board between two tenths (its files of 2026-12-29 at 1.75 mm). */
        coverRim: tenth ? rim : board + 0.5,
        /** The tray wrap's turn-ins stop this short of the wall's sides. */
        inset: board < 2 ? 1.5 : 2,
        /** The relief between two turn-ins: its round, and how far short of the rim's fold the round stops. */
        reliefR: radius,
        reliefGap: board > 1.5 ? radius : Math.min(0.5, Math.max(0.3, board - 0.3)),
        /** The tabs under the tray start this far down from the wall's fold. */
        underGap: board <= 1 ? board / 4 : Math.max(0.5, Math.floor((board + 1) / 2 + 1e-4) / 2),
        /** The cover stands this far past the tray on each side. */
        overhang: Math.max(3, board),
        /** The rear strip is this much narrower than the tray. */
        stripInset: board < 2 ? 2.3 : 3.3,
    };
}

export function squareBookSizes(length: number, width: number, depth: number, board: number) {
    const coverWidth = width + Math.max(3, board);
    // The recesses in the tray's edge that the cover's magnets meet. The count was read as 1 up to a length of 110,
    // 2 from 120 to 215, 3 from 220 to 275 and 4 from 301.
    const recess = Math.min(29.5, length / 4 - 5);
    const recessInset = Math.min(20, length / 8);
    // The strip's turn-in was read as 15 up to a length of 198.3 and as 20 from 220.
    // No wider than half a side it goes round to (36010102 at 215 x 30).
    const turn = Math.min(length >= 200 ? 20 : 15, whole(depth / 2), whole(width / 2));
    return {
        recess,
        recesses: length < 120 ? 1 : length < 220 ? 2 : length < 300 ? 3 : 4,
        /** The cover's short cuts, from the tray's side: on a box under 100 the middle of a magnet of 15 at most. */
        coverSlit: recessInset + (length < 100 ? Math.min(15, recess) : recess) / 2,
        /** The tray wrap's glue lugs and the rear strip's turn-in. */
        turn,
        /** The tabs under the tray. */
        under: Math.min(20, near(Math.min(length, width) / 3)),
        /** The cover wrap's turn-ins, at the sides and (with the board) at the ends. */
        coverSide: Math.min(length >= 150 ? 25 : 20, whole(coverWidth / 2)),
        coverEnd: Math.min(30 + board, coverWidth / 2),
        /** How far the cover's lining runs up its spine. */
        liningReturn: Math.max(15, near(depth / 2)),
    };
}

/**
 * Half of a relief between two turn-ins: from the wall's line a round, then the straight line that touches it and
 * leaves the turn-in's side 1.5 or 2 mm over the round's top, as far as the wrap's fold.
 */
export function squareBookRelief(board: number, rimY: number, foldY: number) {
    const { inset, reliefR: r, reliefGap } = squareBookBoard(board);
    const top = rimY - reliefGap;
    const angle = Math.atan2(inset - r, inset) + Math.asin(r / Math.hypot(inset, inset - r));
    const at = (turn: number) => ({ dx: r * Math.sin(turn), y: top - r + r * Math.cos(turn) });
    const foot = inset - (foldY - (top - inset)) / Math.tan(angle);
    return {
        inset,
        shoulder: top - 2 * r,
        /** From the wall's line at `x` to the wrap's fold, towards `sign`. */
        half: (x: number, sign: number) => [
            ...Array.from({ length: 13 }, (_, i) => at((angle * i) / 12)).map(({ dx, y }) => ({ x: x + sign * dx, y })),
            { x: x + sign * foot, y: foldY },
        ],
    };
}
