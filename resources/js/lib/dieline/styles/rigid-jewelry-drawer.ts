import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, round, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';
import { drawerBleedPolygon, drawerPaperPanels, sleeveBoardPanels, sleevePaperPanels, type SleeveTooling } from './rigid-extra';
import { trayBoard } from './rigid-magnetic-gift';
import { sheetGrid } from './sheetGrid';

/**
 * Jewellery drawer box, from Pacdora's 362010 (its .ai sheets: 184 × 104 × 42 mm manufacture size, 2 mm board;
 * docs/pacdora-reverse-engineering/jewellery-drawer-362010.md). It is made as the rigid drawer 362011 is
 * (rigid-extra.ts): a one-piece tray in a sleeve closed at its far end. Its tray's wrap only turns 20 mm down
 * inside the walls, no paper lies on its floor, and its right wall has a slot for a pull.
 *
 * Inputs are Pacdora's manufacture size: the tray's floor board (L × W) and its walls' height, outside.
 */

/** How far the tray's wrap turns down inside its walls (mm): half their height at most, and not more on a short box. */
const trayTurnIn = (L: number, H: number) => Math.min(L <= 200 ? 20 : 30, Math.floor(H / 2));
/** How far the sleeve's wrap turns in at its open end, and over its first face (mm). */
const sleeveReach = (L: number, H: number) => ({ end: Math.min(L <= 150 ? 15 : L <= 250 ? 20 : 30, H / 2 + 3.15), top: Math.min(25, Math.max(20, Math.round((H + 6.3) / 4)), H / 2 + 3.15) });
/** The slot for the pull in the middle of the right wall, and the rounds at the ends of the wrap's cut over it (mm). */
const PULL = { width: 3, length: 18.5, round: 1.5 };
/** The play the sleeve's sheets are drawn for (mm). */
const CLEARANCE = 1.5;

/** The wrap's cut over the slot: a line, with a half round open outwards at each end. */
function pullCut(x: number, y: number, length: number): { a: Pt; b: Pt }[] {
    const r = PULL.round;
    const steps = 12;
    const ends = [-1, 1].flatMap((way) => {
        const cy = y + way * (length / 2 + r);
        const at = (i: number) => pt(x - r * Math.cos((Math.PI * i) / steps), cy - way * r * Math.sin((Math.PI * i) / steps));
        return Array.from({ length: steps }, (_, i) => ({ a: at(i), b: at(i + 1) }));
    });
    return [{ a: pt(x, y - length / 2), b: pt(x, y + length / 2) }, ...ends];
}

/** The sheets, in Pacdora's order. */
const PARTS = ['sleeve-board', 'sleeve', 'base-board', 'drawer'] as const;

export function generateRigidJewelryDrawer(params: BoxParams): DielineResult {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? toMm(own, params.unit) : t || 2;
    // Low or narrow boxes get a shorter slot, or none.
    const pull = { width: PULL.width, length: Math.min(PULL.length, W * 0.4) };
    const hasPull = H >= 12 && pull.length >= 8;
    const strip = L + board + 1;
    // The sleeve board's creases stop this far from its ends, where it is cut through.
    const end = Math.min(board < 2 ? 3 : 4, strip / 10);
    const tooling: SleeveTooling = { shoulder: Math.min(Math.max(L, W) < 200 ? 15 : 20, Math.round((H + 6.3) / 3)), pitch: Math.max(1, Math.floor(strip / 5)), slot: Math.round(H / 2), narrower: 1.2, reach: sleeveReach(L, H) };

    const sleeveBoard = sleeveBoardPanels(L, W, H, board, CLEARANCE, tooling).map((panel): Panel =>
        panel.hinge ? { ...panel, hinge: { a: pt(panel.hinge.a.x + end, panel.hinge.a.y), b: pt(panel.hinge.b.x - end, panel.hinge.b.y) } } : panel,
    );
    // The strip over the board's edge is cut between the sleeve's faces.
    const sleeveWrap = sleevePaperPanels(L, W, H, board, CLEARANCE, 18, tooling).map((panel): Panel => ({ ...panel, bends: undefined }));
    const inset = board === 3 ? 1 : 0.5;
    const wrap = drawerPaperPanels(L, W, H, board, true, trayTurnIn(L, H)).map((panel): Panel => {
        // The first half millimetre of the long walls' rims folds with the corner flaps.
        if (panel.id === 'drawer-top-gap' || panel.id === 'drawer-bottom-gap') {
            const { a, b } = panel.hinge!;
            const y = a.y + (panel.id === 'drawer-top-gap' ? inset : -inset);
            return { ...panel, creases: [a, b].map((p) => ({ a: p, b: pt(p.x, y) })) };
        }
        if (panel.id !== 'drawer-left-wall' && panel.id !== 'drawer-right-wall') return panel;
        const { a, b } = panel.hinge!;
        // The short walls' ends run on 0.15 mm past the floor's corners: no line there.
        const out = panel.id === 'drawer-left-wall' ? -0.15 : 0.15;
        const wall = { ...panel, bends: [a, b].map((p) => ({ a: p, b: pt(p.x + out, p.y) })) };
        if (!hasPull || panel.id === 'drawer-left-wall') return wall;
        return { ...wall, slits: pullCut(a.x + H / 2, (a.y + b.y) / 2, pull.length) };
    });
    const { panels, labels } = sheetGrid([
        [
            ['Hard board paper on the back panel of the exterior box', sleeveBoard.filter((panel) => panel.id === 'sboard-end')],
            ['Hard board paper of exterior box', sleeveBoard.filter((panel) => panel.id !== 'sboard-end')],
            ['Wrapping paper of exterior box', sleeveWrap],
        ],
        [
            ['Hard board paper of interior box', trayBoard({ tray: { length: L, width: W, height: H }, board, short: trayTurnIn(L, H), pull: hasPull ? pull : { width: 0, length: 0 } })],
            ['Wrapping paper of interior box', wrap],
        ],
    ]);
    // The narrow back panel's long name has the room up to the next sheet.
    labels[0].width = labels[1].x - labels[0].x - 10;
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 1), height: round(height, 1), quantity: 1 });
    const size = (along: number, grow: number, high: number) => ({ length: round(L + along, 2), width: round(W + grow, 2), depth: round(H + high, 2) });
    return {
        drawerOpensRight: true,
        ...buildDielineResult(panels, {
            parts: [...PARTS],
            combinedSheet: true,
            sheetLabels: labels,
            bleedPolygon: drawerBleedPolygon,
            sizes: { inner: size(-2 * board, -2 * board, -board), knife: size(0, 0, 0), outer: size(board + 2, 2 * board + 3, 2 * board + 3), foldOffset: 0 },
        }),
        chipboard: [
            piece('base-board', 'Tray board (one piece, V-grooved)', L + 2 * H, W + 2 * H),
            piece('sleeve-board', 'Sleeve board strip (one piece, V-grooved)', strip, 2 * (W + H + 4 + 4 * board)),
            piece('sleeve-board', 'Sleeve back panel', H + 2 + 2 * board, W + 2 + 2 * board),
        ],
    };
}
