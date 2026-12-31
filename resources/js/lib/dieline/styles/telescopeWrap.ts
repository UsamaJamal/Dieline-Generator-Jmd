/**
 * What Pacdora steps with the greyboard and the size on the wraps of its telescope boxes 36601008 and 36601009, read
 * through its editor's knife data on 2026-12-30 (fixtures/dielines/knife-36601008.json, knife-36601009.json). The base
 * and the lid wrap follow the same steps; all lengths are millimetres.
 */
export type TelescopeWrapFit = {
    /** A wrap wall is this much longer than its board wall. */
    wallExtra: number;
    /** The corner reliefs and the slot's round end: radius… */
    reliefR: number;
    /** …and how far out from the bottom's corner the relief's centre lies. */
    reliefAt: number;
    /** The short wall's turn-in steps in by this much, from this far past the wall. */
    turnInStep: number;
    /** Half the slot between an ear's turn-in and the long wall's. */
    slotHalf: number;
    /** The slot's round end is this far past the wall. */
    slotTip: number;
};

/** A hair either side of a step's edge, so 2.0000001 mm (an inch size converted) still counts as 2. */
const upTo = (board: number, edge: number) => board <= edge + 1e-4;
const from = (board: number, edge: number) => board >= edge - 1e-4;

export function telescopeWrapFit(board: number): TelescopeWrapFit {
    // The reliefs and the slot's end grow with the board between 1.5 and 2.5 mm, and stay put either side.
    const reliefR = Math.min(1.5, Math.max(0.5, board - 1));
    return {
        // In whole tenths. Read at every 0.1 mm of board from 0.5 to 4.
        wallExtra: Math.round((0.475 + 0.414 * board) * 10) / 10,
        reliefR,
        reliefAt: reliefR + Math.min(0.7, board),
        turnInStep: upTo(board, 1) ? board / 4 : from(board, 3) ? 1 : 0.5,
        slotHalf: from(board, 2) ? 2 : 1.5,
        slotTip: reliefR > 0.5 ? reliefR : Math.min(0.5, Math.max(0.3, board - 0.3)),
    };
}

/** The wraps' turn-in, and their corner ears' width: 15 mm, 20 on a long box, at most half the depth or the width in whole mm. */
export const telescopeTurnIn = (length: number, width: number, depth: number) =>
    Math.min(from(length, 200) ? 20 : 15, Math.floor(Math.min(length, width, depth) / 2 + 1e-4));

/** The turn-in stored with the box where it is the user's own: 15 is what every one of these boxes was saved with. */
export const ownTelescopeTurnIn = (stored: number | undefined) => (stored === undefined || Math.abs(stored - 15) < 0.01 ? undefined : stored);
