import type { BoxParams } from '@/types/design';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { steppedBoard } from './sixGrid204030Profile';
import { lockEndBoard, lockEndLimits, lockEndRules, type LockEndBoard, type LockEndRules } from './lockEnd203010Drawing';

/** What Pacdora 203010 draws a box of this size and board with, and what its Details panel lets each value be. */
export function lockEnd203010Details(p: BoxParams) {
    const { L, W, D: H } = dims(p), { t, own } = steppedBoard(p);
    const board = lockEndBoard(t, undefined, own, H);
    return { L, W, H, own, board, rules: lockEndRules(L, W, H, board), limits: lockEndLimits(L, W, H, board) };
}

const round2 = (v: number) => Math.round(v * 100 + 1e-9) / 100;

/**
 * Pacdora's Info panel: the inside of the base is the Manufacture size less the board's room, its length less the two doubled
 * creases too and its height by half the room; the outside is the lid's. Read at 322 x 204 x 102 on 0.5 mm white (318.4 x 203.4
 * x 101.7, 323.8 x 208.8 x 102.7), F-flute (314 x 203 x 101.5, 327.2 x 216.2 x 103.9), AA (249 x 191 x 95.5, 356 x 298 x 115.5)
 * and BCB held at 10 mm (248 x 190 x 95, 358 x 300 x 116), 30 December 2026.
 */
export function lockEnd203010Sizes(L: number, W: number, H: number, own: number, board: LockEndBoard) {
    const room = lidFit(own), double = 2 * board.roll;
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    return {
        inner: size(L - room - double, W - room, H - room / 2),
        knife: size(L, W, H),
        outer: size(L + board.room, W + board.room + double, H - room / 2 + board.t + own),
        // The creases stand on the Manufacture size: no fold line is moved for the board.
        foldOffset: 0,
    };
}

/** Where the Details panel's values stand among a box's flap sizes. */
export const LOCK_END_KEYS = {
    baseEar: 'cornerFlap', gapX: 'notchWidth', relief: 'dustRelief', gapY: 'notchDepth',
    slots: 'lockCount', slotLength: 'slot', pitch: 'lockSpacing', tabLength: 'tab', slotR: 'slotRadius',
    inner: 'innerWall', innerWall: 'flapSide', step: 'innerRelief',
    lidHeight: 'lidDepth', lidFlap: 'lidFlap', lidEar: 'lidCornerFlap', earRelief: 'relief', pieceGap: 'partGap',
} as const satisfies Record<keyof LockEndRules, string>;
