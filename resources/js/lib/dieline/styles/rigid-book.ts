import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { hinge } from './parts';
import { linerPanels, rigidSizes, wrapPanels } from './rigid';
import { localRigidDxf } from './rigid-local-dxf';
import { generateBook360101, generateBookSquare } from './rigidBook360101';
import { sheetGrid } from './sheetGrid';

/**
 * Rigid book box: a wrapped tray glued onto the back board of a book cover (back board, spine,
 * front board) whose front board closes over the tray like a book.
 *
 * Shown and designed together on one sheet, two rows of three:
 * - Tray: its one-piece V-grooved greyboard (floor and four walls), its wrapping paper and the
 *   liner for its floor.
 * - Cover: its three greyboards (front, spine, back) laid out as they sit in the cover, the one
 *   wrapping paper over all three (turn-ins all round, corners cut on the diagonal) and the liner
 *   inside the front board and the spine (the back board is hidden under the tray).
 *
 * The spine runs along the box's length, so the cover opens along the back long edge.
 */

/** The cover paper's corners are cut on the diagonal this many board thicknesses off the board corner. */
const CORNER_CUT_BOARDS = 1.5;
/** The cover liner stops this short of the cover's outer edges (mm). */
const LINER_INSET = 3;

/** One-piece V-grooved tray board: the floor with a wall on each side; the corners are cut away. */
function trayBoardPanels(Lo: number, Wo: number, H: number): Panel[] {
    const p = 'base-board';
    const floor = `${p}-floor`;
    const wall = (name: string, polygon: Pt[], a: Pt, b: Pt): Panel => ({
        id: `${p}-${name}`,
        name: `Tray board ${name}`,
        polygon,
        hinge: hinge(a, b),
        parentId: floor,
        foldAngle: 90,
        side: 'outside',
        part: p,
    });
    return [
        { id: floor, name: 'Tray board floor', polygon: rect(0, 0, Lo, Wo), foldAngle: 0, side: 'outside', part: p },
        wall('back', rect(0, -H, Lo, H), pt(0, 0), pt(Lo, 0)),
        wall('front', rect(0, Wo, Lo, H), pt(0, Wo), pt(Lo, Wo)),
        wall('left', rect(-H, 0, H, Wo), pt(0, 0), pt(0, Wo)),
        wall('right', rect(Lo, 0, H, Wo), pt(Lo, 0), pt(Lo, Wo)),
    ];
}

/**
 * The cover's three faces stacked down the sheet: front (top), spine, back (bottom, the root).
 * Each folds 90° on the edge it shares with the one below, so closed the front lies over the back.
 */
function coverFaces(part: 'lid' | 'lid-board', length: number, width: number, spine: number, names: [string, string, string]): Panel[] {
    const id = (name: string) => `${part}-${name}`;
    const backY = width + spine;
    return [
        { id: id('back'), name: names[2], polygon: rect(0, backY, length, width), foldAngle: 0, side: 'outside', part },
        {
            id: id('spine'),
            name: names[1],
            polygon: rect(0, width, length, spine),
            hinge: hinge(pt(0, backY), pt(length, backY)),
            parentId: id('back'),
            foldAngle: 90,
            side: 'outside',
            part,
        },
        {
            id: id('front'),
            name: names[0],
            polygon: rect(0, 0, length, width),
            hinge: hinge(pt(0, width), pt(length, width)),
            parentId: id('spine'),
            foldAngle: 90,
            side: 'outside',
            part,
        },
    ];
}

/**
 * The cover's wrapping paper: the three faces with turn-ins all round. Each corner is cut on the
 * diagonal `cut` off the board's corner; the paper there stays whole (the top or bottom turn-in
 * and the side turn-in meet without a cut). The side turn-ins are cut apart at the spine.
 */
function coverWrapPanels(length: number, width: number, spine: number, turnIn: number, cut: number): Panel[] {
    const panels = coverFaces('lid', length, width, spine, ['Book Front Cover', 'Book Spine', 'Book Back Cover']);
    const t = turnIn;
    const Y = 2 * width + spine;
    // The diagonal cut runs from (-t, m) to (m, -t), `cut` off the corner; d is where it meets the 45° line.
    const m = Math.min(Math.max(0, t - cut * Math.SQRT2), width / 2, length / 2);
    const d = (t - m) / 2;
    const turnin = (name: string, parent: string, polygon: Pt[], a: Pt, b: Pt, bends?: { a: Pt; b: Pt }[]): Panel => ({
        id: `lid-turnin-${name}`,
        name: `Cover Turn-in ${name.replace('-', ' ')}`,
        polygon,
        hinge: hinge(a, b),
        parentId: `lid-${parent}`,
        foldAngle: 180,
        side: 'inside',
        part: 'lid',
        ...(bends ? { bends } : {}),
    });
    panels.push(
        turnin('top', 'front', [pt(0, 0), pt(-d, -d), pt(m, -t), pt(length - m, -t), pt(length + d, -d), pt(length, 0)], pt(0, 0), pt(length, 0)),
        turnin('bottom', 'back', [pt(0, Y), pt(-d, Y + d), pt(m, Y + t), pt(length - m, Y + t), pt(length + d, Y + d), pt(length, Y)], pt(0, Y), pt(length, Y)),
    );
    // Side turn-ins, one per face; the left ones drawn, the right ones mirrored.
    const faces: [string, number, number][] = [
        ['front', 0, width],
        ['spine', width, width + spine],
        ['back', width + spine, Y],
    ];
    for (const [face, y0, y1] of faces) {
        for (const side of ['left', 'right'] as const) {
            const at = (q: Pt) => (side === 'left' ? q : pt(length - q.x, q.y));
            const top = face === 'front';
            const bottom = face === 'back';
            const polygon = [
                pt(0, y0),
                ...(top ? [pt(-d, -d), pt(-t, m)] : [pt(-t, y0)]),
                ...(bottom ? [pt(-t, Y - m), pt(-d, Y + d)] : [pt(-t, y1)]),
                pt(0, y1),
            ].map(at);
            const bends = top ? [{ a: at(pt(0, 0)), b: at(pt(-d, -d)) }] : bottom ? [{ a: at(pt(0, Y)), b: at(pt(-d, Y + d)) }] : undefined;
            // Mirroring flips the winding: put it back.
            panels.push(turnin(`${face}-${side}`, face, side === 'left' ? polygon : polygon.reverse(), at(pt(0, y0)), at(pt(0, y1)), bends));
        }
    }
    return panels;
}

/** Liner inside the front board and the spine, LINER_INSET short of the cover's outer edges. */
function coverLinerPanels(length: number, width: number, spine: number): Panel[] {
    const i = LINER_INSET;
    const w = length - 2 * i;
    const h = width - i;
    return [
        { id: 'lid-liner-front', name: 'Cover liner front', polygon: rect(0, 0, w, h), foldAngle: 0, side: 'outside', part: 'lid-liner' },
        {
            id: 'lid-liner-spine',
            name: 'Cover liner spine',
            polygon: rect(0, h, w, Math.max(1, spine - i)),
            hinge: hinge(pt(0, h), pt(w, h)),
            parentId: 'lid-liner-front',
            foldAngle: 90,
            side: 'outside',
            part: 'lid-liner',
        },
    ];
}

/** The sheets, in their order on the combined sheet. */
export const BOOK_PARTS = ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner'] as const;

export function generateRigidBook(params: BoxParams): DielineResult {
    const measured = generateBook360101(params) ?? generateBookSquare(params);
    if (measured) return measured;
    const s = rigidSizes(params);
    const board = s.board;
    // The tray's walls stand on its floor board.
    const wall = s.base.height - board;
    const cover = { length: s.lid.length, width: s.lid.width, spine: s.base.height };
    const { panels, labels } = sheetGrid([
        [
            ['Tray · greyboard', trayBoardPanels(s.base.length, s.base.width, wall)],
            ['Tray · wrapping paper', wrapPanels('base', s.base.length, s.base.width, wall, s.turnIn, board)],
            ['Tray · liner', linerPanels(s.liner.length, s.liner.width, 0)],
        ],
        [
            ['Cover · greyboard', coverFaces('lid-board', cover.length, cover.width, cover.spine, ['Lid board', 'Spine board', 'Base board'])],
            ['Cover · wrapping paper', coverWrapPanels(cover.length, cover.width, cover.spine, s.turnIn + board, CORNER_CUT_BOARDS * board)],
            ['Cover · liner', coverLinerPanels(cover.length, cover.width, cover.spine)],
        ],
    ]);
    const r = (v: number) => round(v, 1);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({
        part,
        name,
        width: r(width),
        height: r(height),
        quantity: 1,
    });
    const chipboard = [
        piece('base-board', 'Tray board (one piece, V-grooved)', s.base.length + 2 * wall, s.base.width + 2 * wall),
        piece('lid-board', 'Book back board', cover.length, cover.width),
        piece('lid-board', 'Book spine board', cover.length, cover.spine),
        piece('lid-board', 'Book front board', cover.length, cover.width),
    ];
    return {
        ...buildDielineResult(panels, { parts: [...BOOK_PARTS], combinedSheet: true, sheetLabels: labels }),
        ...localRigidDxf(params),
        chipboard,
    };
}
