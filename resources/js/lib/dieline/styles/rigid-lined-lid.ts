import type { BoxParams, ChipboardPiece, DielineResult, Panel } from '../../../types/design';
import { rect, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { asLid } from './rigid-jewelry-gift';
import { trayBoard, trayWrap, type MagneticGiftSizes } from './rigid-magnetic-gift';
import { sheetGrid } from './sheetGrid';

/**
 * Box with lid, luxury box, from Pacdora's 360011 (its .ai sheets: 184.3 × 104.3 × 42.15 mm manufacture size, 2 mm
 * board; docs/pacdora-reverse-engineering/box-with-lid-360011.md). A lid as deep as the box shuts over it. Each is a
 * tray made as the magnetic gift box's is (rigid-magnetic-gift.ts): a board, a wrap whose turn-ins line the walls and
 * are glued to the floor, and a paper on that floor.
 *
 * Inputs are Pacdora's manufacture size: the bottom box's floor board (L × W) and its walls' height, outside.
 */

/** The lid's board over the box's: this much longer and wider, on top of its own two walls (mm). */
const LID_PLAY = 2.3;
/** The papers on the floors are this much smaller than the room for them (mm). */
const FLOOR_PLAY = 3;
/** The wraps' walls are this much higher than the boards', down to a whole 0.1 mm. */
const WALL = { base: 0.3, lid: 0.5 };
/** The flaps round the corners: wider on a high box, and at most half as wide as the bottom box is high (whole mm). */
const EAR = { width: 15, high: 20, from: 150 };
const GLUE_EDGE = 7;

const wrapWall = (height: number, more: number) => Math.floor(10 * (height + more) + 1e-6) / 10;

export function linedLidSizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? toMm(own, params.unit) : t || 2;
    const grow = 2 * board + LID_PLAY;
    return {
        board,
        tray: { length: L, width: W, height: H },
        lid: { length: L + grow, width: W + grow, height: H + board },
    };
}

export function generateRigidLinedLid(params: BoxParams): DielineResult {
    const { board, tray, lid } = linedLidSizes(params);
    const sheets = (box: MagneticGiftSizes['tray'], wall: number) => {
        const sizes: MagneticGiftSizes = {
            ...{ board, tray: box, turn: 0, cover: { length: 0, flap: 0, top: 0, spine: 0, bottom: 0 } },
            plain: { ear: tray.height >= EAR.from ? EAR.high : Math.min(EAR.width, Math.floor(tray.height / 2)) },
            lined: {
                glue: GLUE_EDGE,
                wall: wrapWall(box.height, wall) - box.height,
                // Down to the floor board, to the nearest half millimetre.
                lining: Math.round(2 * (box.height - board)) / 2,
            },
        };
        // Pacdora creases the front end of the left wall's 0.15 mm edge strip, and only that one.
        const wrap = trayWrap(sizes).map((panel) => (panel.id === 'base-left' ? { ...panel, creases: panel.bends?.slice(1) } : panel));
        return [trayBoard(sizes), wrap];
    };
    const paper = (part: 'liner' | 'lid-liner', name: string, box: MagneticGiftSizes['tray']): Panel[] => {
        const inside = (v: number) => Math.max(5, v - 2 * board - FLOOR_PLAY);
        return [{ id: `${part}-floor`, name, polygon: rect(0, 0, inside(box.length), inside(box.width)), foldAngle: 0, side: 'outside', part }];
    };
    const [bottomBoard, bottomWrap] = sheets(tray, WALL.base);
    const [topBoard, topWrap] = sheets(lid, WALL.lid).map(asLid);
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper of bottom box', bottomBoard],
            ['Outside - Wrapping paper of bottom box', bottomWrap],
            ['Inside - Wrapping paper of bottom box', paper('liner', 'Tray Floor lining', tray)],
        ],
        [
            ['Hard board paper of top box', topBoard],
            ['Outside - Wrapping paper of top box', topWrap],
            ['Inside - Wrapping paper of top box', paper('lid-liner', 'Lid Top lining', lid)],
        ],
    ]);
    const piece = (part: ChipboardPiece['part'], name: string, box: MagneticGiftSizes['tray']): ChipboardPiece => ({
        ...{ part, name, quantity: 1 },
        width: round(box.length + 2 * box.height, 1),
        height: round(box.width + 2 * box.height, 1),
    });
    const { length: L, width: W, height: H } = tray;
    const size = (grow: number, depth: number) => ({ length: round(L + grow, 2), width: round(W + grow, 2), depth: round(depth, 2) });
    return {
        ...buildDielineResult(panels, {
            parts: ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner'],
            combinedSheet: true,
            sheetLabels: labels,
            sizes: { inner: size(-2 * board - 0.3, H - board - 0.15), knife: size(0, H), outer: size(2 * board + LID_PLAY + 0.3, wrapWall(H + board, WALL.lid)), foldOffset: 0 },
        }),
        chipboard: [piece('base-board', 'Bottom board (one piece, V-grooved)', tray), piece('lid-board', 'Top board (one piece, V-grooved)', lid)],
    };
}
