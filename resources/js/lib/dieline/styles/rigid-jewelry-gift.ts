import type { BoxParams, ChipboardPiece, DielineResult, Panel } from '../../../types/design';
import { pt, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { trayBoard, trayWrap, type MagneticGiftSizes } from './rigid-magnetic-gift';
import { SHOULDER_PARTS, shoulderNeckWrap } from './rigid-shoulder';
import { sheetGrid } from './sheetGrid';

/**
 * Jewelry gift box, from Pacdora's 36018004 (its .ai sheets: 370 × 120 × 45 mm manufacture size, 2 mm board;
 * docs/pacdora-reverse-engineering/jewelry-gift-36018004.md). It is made as the rigid shoulder box is
 * (rigid-shoulder.ts): a tray for the bottom and one for the top, and between them an interior frame of two
 * L-shaped pieces. Here both trays are the same, and 10 mm of the frame shows between them.
 *
 * Inputs are Pacdora's manufacture size: one tray's floor board (L × W) and its walls' height, outside.
 */

/** The frame that shows between the bottom and the top (mm). */
const BAND = 10;
/** How far the frame's boards stop short of the trays' insides (mm). */
const FRAME_PLAY = 1.1;
/** On a frame higher than this its boards interlock at every quarter (mm). */
const TALL = 110;
/** The paper over the board's edge is this much wider than the board (mm). */
const RIM = 0.5;

export function jewelryGiftSizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? toMm(own, params.unit) : t || 2;
    /** The flaps round the corners of the trays, and round the ends of the frame's left piece. */
    const flap = H >= 120 ? 30 : Math.min(20, Math.floor(H / 2));
    const inside = { long: L - 2 * board, short: W - 2 * board };
    return {
        board,
        tray: { length: L, width: W, height: H },
        flap,
        /** How far the trays' wraps turn down inside their walls. */
        turnIn: Math.min(L <= 100 ? 15 : 20, Math.floor(H / 2)),
        frame: {
            long: inside.long - FRAME_PLAY,
            short: inside.short - FRAME_PLAY,
            height: 2 * (H - board) + BAND,
            turnIn: Math.max(5, Math.min(H > 35 ? 30 : 20, Math.floor(inside.short / 2) - 1)),
        },
        inside,
    };
}

/** The bottom tray's sheets as the top's. */
export const asLid = (panels: Panel[]): Panel[] => {
    const lid = <T extends string | undefined>(id: T) => id?.replace(/^base/, 'lid') as T;
    return panels.map((panel) => ({
        ...panel,
        id: lid(panel.id),
        part: lid(panel.part),
        name: panel.name.replace(/^Tray/, 'Lid'),
        ...(panel.parentId ? { parentId: lid(panel.parentId) } : {}),
        ...(panel.faceOf ? { faceOf: lid(panel.faceOf) } : {}),
    }));
};

/**
 * One L-shaped board of the frame. Its ends interlock with the other's: the left one's stand out over the outer
 * quarters of the height and the right one's over the middle half, or on a high frame over every other quarter. The groove between its walls is cut through
 * at both ends, with a bridge beside each cut.
 */
function frameBoard(key: 'a' | 'b', long: number, short: number, height: number, board: number, tall: boolean): Panel[] {
    const part = `sleeve-${key}-board` as const;
    const name = `Frame ${key === 'a' ? 'left' : 'right'} board`;
    const [on, off] = key === 'a' ? [0, board] : [board, 0];
    const quarters = tall ? [on, off, on, off] : [on, off, off, on];
    const all = long + short;
    const cut = Math.min(4, 2 * board);
    const rows = quarters.flatMap((x, i) => [[x, (height * i) / 4], [x, (height * (i + 1)) / 4]]);
    const bends = [[cut, 2 * cut], [height - 2 * cut, height - cut]].map(([a, b]) => ({ a: pt(long, a), b: pt(long, b) }));
    return [
        { id: `${part}-long`, name: `${name} long wall`, polygon: [pt(long, 0), pt(long, height), ...rows.map(([x, y]) => pt(x, y)).reverse()], foldAngle: 0, side: 'outside', part },
        {
            id: `${part}-short`,
            name: `${name} short wall`,
            polygon: [pt(long, 0), ...rows.map(([x, y]) => pt(all - x, y)), pt(long, height)],
            hinge: hinge(pt(long, 2 * cut), pt(long, height - 2 * cut)),
            bends,
            parentId: `${part}-long`,
            foldAngle: 90,
            side: 'outside',
            part,
        },
    ];
}

export function generateRigidJewelryGift(params: BoxParams): DielineResult {
    const { board, tray, turnIn, flap, frame, inside } = jewelryGiftSizes(params);
    const sizes: MagneticGiftSizes = { board, tray, short: turnIn, plain: { ear: flap }, turn: 0, cover: { length: 0, flap: 0, top: 0, spine: 0, bottom: 0 } };
    const [bottomBoard, bottomWrap] = [trayBoard(sizes), trayWrap(sizes)];
    // The frame's wraps go over its boards, the left one's round both its ends too.
    const wrap = (key: 'a' | 'b', long: number) =>
        shoulderNeckWrap(key, long, inside.short - 1.6, frame.height, board + RIM, frame.turnIn, key === 'a' ? flap : 0, board / 2).map((panel) => ({ ...panel, name: panel.name.replace(/^Neck/, 'Frame') }));
    const { panels, labels } = sheetGrid([
        [['Hard board paper of bottom box', bottomBoard], ['Wrapping paper of bottom box', bottomWrap]],
        [['Hard board paper of top box', asLid(bottomBoard)], ['Wrapping paper of top box', asLid(bottomWrap)]],
        [['Left - Hard board paper of interior frame', frameBoard('a', frame.long, frame.short, frame.height, board, frame.height > TALL)], ['Left - wrapping paper of interior frame', wrap('a', inside.long - 0.8)]],
        [['Right - Hard board paper of interior frame', frameBoard('b', frame.long, frame.short, frame.height, board, frame.height > TALL)], ['Right - wrapping paper of interior frame', wrap('b', inside.long - FRAME_PLAY)]],
    ]);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 1), height: round(height, 1), quantity: 1 });
    const { length: L, width: W, height: H } = tray;
    const size = (grow: number, depth: number) => ({ length: round(L + grow, 2), width: round(W + grow, 2), depth: round(depth, 2) });
    return {
        ...buildDielineResult(panels, {
            parts: [...SHOULDER_PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            sizes: { inner: size(-4 * board - 0.6, frame.height), knife: size(0, H), outer: size(0.3, 2 * H + BAND + 0.3), foldOffset: 0 },
        }),
        chipboard: [
            piece('base-board', 'Bottom board (one piece, V-grooved)', L + 2 * H, W + 2 * H),
            piece('lid-board', 'Top board (one piece, V-grooved)', L + 2 * H, W + 2 * H),
            piece('sleeve-a-board', 'Frame board left (L-shaped, V-grooved)', frame.long + frame.short, frame.height),
            piece('sleeve-b-board', 'Frame board right (L-shaped, V-grooved)', frame.long + frame.short, frame.height),
        ],
    };
}
