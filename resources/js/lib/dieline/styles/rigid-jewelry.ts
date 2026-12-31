import type { BoxParams, ChipboardPiece, DielineResult } from '../../../types/design';
import { round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { coverBoard, coverPaper, coverWrap, trayBoard, trayWrap, type MagneticGiftSizes } from './rigid-magnetic-gift';
import { sheetGrid } from './sheetGrid';

/**
 * Flip top jewelry box, from Pacdora's 361010 (its .ai sheets: 184 × 104 × 42 mm manufacture size, 2 mm board;
 * docs/pacdora-reverse-engineering/jewelry-361010.md). It is made as the magnetic gift box is (rigid-magnetic-gift.ts):
 * a one-piece tray on the bottom of a one-piece cover, whose front flap magnets hold to the tray. Its tray's wrap
 * only turns 20 mm down inside the walls (at the front as far as it takes to cover the magnets), and no paper lies
 * on its floor.
 *
 * Inputs are Pacdora's manufacture size: the tray's floor board (L × W) and its walls' height, outside.
 */

/** How far the tray's wrap turns down inside its walls (mm). */
const TRAY_TURN_IN = 20;
/** Room for the tray in its cover: across the box and over it, and along it with the board's thickness (mm). */
const PLAY = 1.5;
const LENGTH_PLAY = 6;

/** How far the outer magnets' centres are from the tray's ends (mm). */
const MAGNET_INSET = 27.5;

/**
 * The magnets' centres along the tray's front wall, and the marks for them along the cover's flap, each from its own left
 * end. Read on Pacdora on 31 December 2026 at 104 × 42 mm: one magnet at 60 and 100 mm of length, two at 101, 110, 156
 * and 159, three at 160 and 400. The flap's marks are its own: one stands as far along as the tray's magnet, not in the
 * cover's middle, and the second of two is 3 mm further along than the tray's.
 */
function magnets(length: number, coverLength: number): { magnetXs: number[]; coverMarkXs: number[] } {
    const middle = length / 2;
    if (length <= 100) return { magnetXs: [middle], coverMarkXs: [middle] };
    const last = length - MAGNET_INSET;
    if (length < 160) return { magnetXs: [MAGNET_INSET, last], coverMarkXs: [MAGNET_INSET, last + LENGTH_PLAY / 2] };
    return { magnetXs: [MAGNET_INSET, middle, last], coverMarkXs: [MAGNET_INSET, coverLength / 2, coverLength - MAGNET_INSET] };
}

export function jewelrySizes(params: BoxParams): MagneticGiftSizes {
    const { L, W, D, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? toMm(own, params.unit) : t || 2;
    const tray = { length: L, width: W, height: D };
    const top = W + 2 * board + PLAY;
    // The cover stays as long whatever the board, as on Pacdora from 1 to 4 mm.
    const cover = { length: L + LENGTH_PLAY, flap: D + board + PLAY - 1, top, spine: D + 2 * board + PLAY, bottom: top };
    const turn = board + Math.min(30, cover.length * 0.45, top * 0.5);
    // Over the flap's edge and the bottom's the wrap goes no further than the flap is high.
    return { board, tray, cover, ...magnets(L, cover.length), turn, endTurn: Math.min(turn, D + board - 1.2), short: Math.min(TRAY_TURN_IN, Math.floor(D / 2), W * 0.4) };
}

/** The sheets, in Pacdora's order. */
const PARTS = ['base-board', 'base', 'lid-board', 'lid', 'lid-liner'] as const;

export function generateRigidJewelry(params: BoxParams): DielineResult {
    const s = jewelrySizes(params);
    const { board, tray, cover } = s;
    const { panels, labels } = sheetGrid([
        [['Hard board paper of interior box', trayBoard(s)], ['Wrapping paper of interior box', trayWrap(s)]],
        [
            ['Hard board paper of cover box', coverBoard(s)],
            ['Outside - Wrapping paper of cover box', coverWrap(s)],
            ['Inside - Wrapping paper of cover box', coverPaper(s)],
        ],
    ]);
    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: r(width), height: r(height), quantity: 1 });
    const size = (grow: number, high: number, along = grow) => ({ length: round(tray.length + along, 2), width: round(tray.width + grow, 2), depth: round(tray.height + high, 2) });
    return {
        ...buildDielineResult(panels, {
            parts: [...PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            sizes: { inner: size(-2 * board, -board), knife: size(0, 0), outer: size(2 * board + PLAY, 2 * board + PLAY, LENGTH_PLAY), foldOffset: 0 },
        }),
        chipboard: [
            piece('base-board', 'Tray board (one piece, V-grooved)', tray.length + 2 * tray.height, tray.width + 2 * tray.height),
            piece('lid-board', 'Cover board (one piece, V-grooved)', cover.length, cover.flap + cover.top + cover.spine + cover.bottom),
        ],
    };
}
