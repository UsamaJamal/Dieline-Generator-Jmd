/**
 * The sizes and allowances of Pacdora's "V-slot cover" rigid boxes 36018003, 36018006 and 36018007 (a V-grooved base and lid tray
 * and an interior frame of two L boards, each in its wrap), read through its editor's knife data on 2026-12-30
 * (fixtures/dielines/knife-36018003.json, knife-36018006.json, knife-36018007.json). All follow the same rules; only the lid's depth and the
 * frame's height differ. All lengths are millimetres. The panels are drawn by rigid-vslot-frame-36018006.ts (tray wraps)
 * and rigid-shoulder.ts (boards and frame wraps).
 */

/** A hair under a step's edge, so a size converted from inches still reaches it. */
const from = (value: number, edge: number) => value >= edge - 1e-4;
const whole = (value: number) => Math.floor(value + 1e-4);

/** What steps with the board at the corners of the tray wraps. */
export type VslotCoverCorner = {
    /** The rim strip over the board's edge. */
    rim: number;
    /** The side walls stop this short of the front and back walls. */
    sideInset: number;
    /** The rim strip's corners and the reliefs beside the turn-ins are rounds of this radius. */
    reliefR: number;
    /** The ear's top edge stops this short of the face, its corner cut at 45 degrees. */
    earTopInset: number;
    /** The ear's rim tail: its tip lies this far in and out from the wall's corner… */
    earTailDepth: number;
    /** …and it starts this far out along the front wall's rim. */
    earTailStart: number;
};

/** Without the last digits an inch size leaves: values are cut down to a tenth from here. */
export const vslotCoverMm = (value: number) => Math.round(value * 1e4) / 1e4;

/** To the nearest half millimetre, a tie up. */
const half = (value: number) => Math.round(2 * value + 1e-4) / 2;

/** Read at every 0.1 mm of board from 0.5 to 5 (100 x 100 x 30). */
export function vslotCoverCorner(board: number): VslotCoverCorner {
    return {
        // Down to a whole tenth, in binary numbers as Pacdora adds them: 1.4 and a few others come out a tenth less.
        rim: Math.floor((vslotCoverMm(board) + 0.95 - 1.15) * 10) / 10 + 0.7,
        sideInset: Math.min(1, half(board / 4)),
        reliefR: half(0.8 * board),
        earTopInset: Math.max(2.5, board),
        earTailDepth: board,
        earTailStart: Math.max(half(board / 4), Math.min(0.5, Math.max(0.3, board - 0.3))),
    };
}

/**
 * A tray wrap's wall over a wall of this height: 0.3 mm more, down to a whole tenth. Pacdora adds the two trays up in a
 * different order, and in binary numbers a few heights lose a tenth by it (the base at 42.4 and 43.9, the lid at 32).
 */
export const vslotCoverWrapWall = (part: 'base' | 'lid', height: number) =>
    part === 'base' ? Math.floor((height + 0.3) * 10) / 10 : Math.floor((height + 0.3 - 0.3) * 10) / 10 + 0.3;

/** The V-grooves and the waste corners' nicks: a cut tick this long at each edge, then as much left uncut. */
export const vslotCoverTick = (board: number) => Math.min(4, 2 * board);

/** The tray wraps' turn-in, their corner ears' (and the frame's end flaps') width, and the frame wraps' turn-in. */
export function vslotCoverFlaps(length: number, width: number, depth: number, board: number, frameHeight: number) {
    // The ears widen somewhere over a depth of 105 and by 120: between them nothing was read.
    // Never past the middle of the wall, or of the box's shorter side.
    const middle = whole(Math.min(length, width, depth) / 2);
    const short = width - 1.1 - 2 * board;
    return {
        turnIn: Math.min(from(length, 100) ? 20 : 15, middle),
        ear: Math.min(from(depth, 110) ? 30 : 20, middle),
        frameTurnIn: Math.min(from(frameHeight, 80) ? 30 : 20, whole(Math.min(frameHeight, short) / 2)),
    };
}

/**
 * The same on 36018006, whose turn-ins and ears stop a board short of the wall instead of at its middle (read down to
 * Pacdora's smallest, 45 x 45 x 20). No box over 81 deep was read, so its ears stay 20 there.
 */
export function squareJewelryFlaps(length: number, depth: number, board: number, frameHeight: number) {
    const wall = Math.max(4, depth - board);
    return { turnIn: Math.min(from(length, 100) ? 20 : 15, wall), ear: Math.min(20, wall), frameTurnIn: from(frameHeight, 80) ? 30 : 20 };
}

/** The frame boards' joint: one notch over the middle half, or on a tall frame a finger every quarter of the height. */
export const vslotCoverQuarters = (frameHeight: number) => from(frameHeight, 110);

/** 36018003: the frame stands 10 mm less a board over the base, and the lid is half as deep again as the base. */
export const jewelry36018003 = (depth: number, board: number) => ({ frameHeight: depth + 10 - board, lidDepth: 1.5 * depth });

/** 36018006: two equal trays shut rim to rim over a frame that stands on the floor, 0.3 mm short of both boards. */
export const squareJewelry36018006 = (depth: number, board: number) => ({ frameHeight: 2 * depth + 0.3 - 2 * board, lidDepth: depth });

/** 36018007: the lid is 25 mm deep, more on a deep box (read at 32 depths from 30 to 276). */
export const deepSquareLid36018007 = (depth: number) => Math.max(25, Math.round(0.355 * depth));
