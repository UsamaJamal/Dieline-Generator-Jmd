import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { bounds, polygonsToPath, pt, toMm, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { boardStrip, endBoard, longTubeFit, longTubeFlaps, wrapSheet, type Kind, type WrapOpts, type XY } from './longTube';
import { dims } from './parts';

/**
 * Pacdora 36021001 Drawer Gift Box, from the signed-in DXF downloaded
 * 2026-12-24 at the default 185 x 133 x 100 mm on 2 mm board
 * (fixtures/dielines/drawer-gift-36021001-185x133x100-board-2mm-reference.dxf).
 *
 * Six rigid pieces, stacked as in the DXF: drawer board strip, drawer
 * front board, case board strip, case end board, drawer wrap, case wrap.
 *
 * Construction read from the DXF: the drawer is a board tube 185 mm long
 * whose four panels are depth/width/depth/width (100/133/100/133), closed
 * at the front by a 100 x 133 finger-jointed board and covered by a wrap
 * whose big flap folds over that front board. The case is a shorter board
 * tube (155 mm at defaults, i.e. length - 30, so the drawer front stands
 * proud of the case mouth when shut) whose panels are 6 mm larger each way
 * (106/139/106/139 = size + 2 x board + 2 clearance), closed at the back
 * by a 106 x 139 finger-jointed board under its own wrap.
 *
 * The cutting rules of the boards and wraps are in longTube.ts, read from
 * Pacdora's Manufacture knife at 130 sizes and boards on 2026-12-30.
 */
export const DRAWER_GIFT_36021001 = {
    id: 36021001,
    size: [185, 133, 100] as const,
    board: 2,
    /** Case tube length at defaults: the drawer stands 30 mm proud. */
    caseDepth: 155,
    /** Pieces in the order they stack on the sheet, top first (DXF order). */
    parts: ['drawer-board', 'drawer-front-board', 'case-board', 'case-end-board', 'drawer', 'case'] as DesignPartKey[],
    /** Cut size of each piece at defaults, in `parts` order. */
    partSizes: [
        [185, 466],
        [100, 133],
        [155, 490],
        [106, 139],
        [307.7, 492.8],
        [283.7, 516.8],
    ] as const,
};

export function generateDrawerGift36021001(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const board = params.rigid?.boardThickness !== undefined
        ? toMm(params.rigid.boardThickness, params.unit)
        : toMm(params.thickness, params.unit);
    // 25 mm is the template's own setting: Pacdora fits it to the size. Any other value is the user's.
    const asked = params.rigid?.turnIn !== undefined ? toMm(params.rigid.turnIn, params.unit) : 25;
    const turnIn = Math.abs(asked - 25) < 1e-6 ? longTubeFlaps(L, W, D, board).turnIn : asked;
    const clearance = params.rigid?.lidClearance !== undefined ? toMm(params.rigid.lidClearance, params.unit) : 2;
    const f = resolveFlaps(params);
    const fit = longTubeFit(board, clearance);
    const caseDepth = f.drawerGiftCaseDepth;
    const drawerPanels = [D, W, D, W];
    const casePanels = [D + fit, W + fit, D + fit, W + fit];
    const wrapOpts = (kind: Kind): WrapOpts => ({
        board,
        endFlap: kind === 'case' ? f.drawerGiftEndFlap + fit : f.drawerGiftEndFlap - 0.5,
        sideFlap: f.drawerGiftSideFlap,
        glue: f.drawerGiftGlue,
        turnIn,
        bleed: f.bleed,
    });

    const caseWrap = wrapSheet('case', 'case', caseDepth, casePanels, wrapOpts('case'));
    const drawerWrap = wrapSheet('drawer', 'drawer', L, drawerPanels, wrapOpts('drawer'));
    // The formulas above trace each piece from its first row down; the
    // DXF (y up) shows them the other way up, turn-in at the top, stacked
    // drawer board first. Flip every piece so the sheet, the part exports
    // and the DXF all agree edge to edge.
    const flip = (panels: Panel[], bleed?: XY[]) => {
        const h = bounds(panels.map((panel) => panel.polygon)).height;
        return {
            panels: panels.map((panel) => ({
                ...panel,
                polygon: panel.polygon.map((point) => pt(point.x, h - point.y)),
                hinge: panel.hinge
                    ? { a: pt(panel.hinge.a.x, h - panel.hinge.a.y), b: pt(panel.hinge.b.x, h - panel.hinge.b.y) }
                    : undefined,
                ...(panel.slits ? { slits: panel.slits.map(({ a, b }) => ({ a: pt(a.x, h - a.y), b: pt(b.x, h - b.y) })) } : {}),
            })),
            bleed: bleed?.map(([x, y]): XY => [x, h - y]),
        };
    };
    const pieces: { part: DesignPartKey; label: string; panels: Panel[]; bleed?: XY[] }[] = [
        { part: 'drawer-board', label: 'Hard board paper of interior box', ...flip(boardStrip('drawer', 'drawer-board', L, drawerPanels, board, 'right')) },
        { part: 'drawer-front-board', label: 'Back - Hard board paper of interior box', ...flip([endBoard('drawer-front-board', 'Drawer Front Board', 'drawer-front-board', D, W, board)]) },
        { part: 'case-board', label: 'Back - Hard board paper of exterior box', ...flip(boardStrip('case', 'case-board', caseDepth, casePanels, board, 'left')) },
        { part: 'case-end-board', label: 'Hard board paper of exterior box', ...flip([endBoard('case-end-board', 'Case End Board', 'case-end-board', D + fit, W + fit, board)]) },
        { part: 'drawer', label: 'Wrapping paper of interior box', ...flip(drawerWrap.panels, drawerWrap.bleed) },
        { part: 'case', label: 'Wrapping paper of exterior box', ...flip(caseWrap.panels, caseWrap.bleed) },
    ];

    const bleedMm = f.bleed;
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    for (const piece of pieces) {
        const single = buildDielineResult(piece.panels, { bleed: 0 });
        partPaths[piece.part] = {
            cutPath: single.cutPath,
            creasePaths: single.creasePaths,
            bleedPath: piece.bleed && bleedMm > 0
                ? polygonsToPath([piece.bleed.map(([x, y]) => pt(x, y))])
                : '',
        };
    }

    // Pacdora grid (live screenshot 2026-12-28): interior row over
    // exterior row, each row back/end board | hard board strip | wrapping
    // paper. Geometry unchanged, only placed; columns as wide as their
    // widest sheet, 60 mm apart like 360210.
    const byPart = Object.fromEntries(pieces.map((piece) => [piece.part, piece]));
    const rows = [
        [byPart['drawer-front-board'], byPart['drawer-board'], byPart.drawer],
        [byPart['case-end-board'], byPart['case-board'], byPart.case],
    ];
    const gap = 60;
    const sizeOf = (piece: (typeof pieces)[number]) => bounds(piece.panels.map((p) => p.polygon));
    const colX = [0];
    for (let c = 1; c < 3; c++) {
        colX.push(colX[c - 1] + Math.max(...rows.map((row) => sizeOf(row[c - 1]).width)) + gap);
    }
    const laid: Panel[] = [];
    const labels: { text: string; x: number; y: number; width: number }[] = [];
    const bleedPaths: string[] = [];
    let y = 0;
    for (const row of rows) {
        row.forEach((piece, c) => {
            const b = sizeOf(piece);
            const dx = colX[c] - b.minX;
            const dy = y - b.minY;
            for (const panel of piece.panels) {
                laid.push({
                    ...panel,
                    polygon: translate(panel.polygon, dx, dy),
                    hinge: panel.hinge ? { a: pt(panel.hinge.a.x + dx, panel.hinge.a.y + dy), b: pt(panel.hinge.b.x + dx, panel.hinge.b.y + dy) } : undefined,
                    ...(panel.slits ? { slits: panel.slits.map(({ a, b }) => ({ a: pt(a.x + dx, a.y + dy), b: pt(b.x + dx, b.y + dy) })) } : {}),
                });
            }
            if (piece.bleed && bleedMm > 0) {
                bleedPaths.push(polygonsToPath([piece.bleed.map(([px, py]) => pt(px + dx, py + dy))]));
            }
            labels.push({ text: piece.label, x: colX[c], y: y - 8, width: b.width });
        });
        y += Math.max(...row.map((piece) => sizeOf(piece).height)) + gap + 30;
    }

    const chipboard: ChipboardPiece[] = [
        { part: 'case-board', name: 'Case board strip', width: caseDepth, height: 2 * (W + D + 2 * fit), quantity: 1 },
        { part: 'case-end-board', name: 'Case end board', width: D + fit, height: W + fit, quantity: 1 },
        { part: 'drawer-board', name: 'Drawer board strip', width: L, height: 2 * (W + D), quantity: 1 },
        { part: 'drawer-front-board', name: 'Drawer front board', width: D, height: W, quantity: 1 },
    ];

    const result = buildDielineResult(laid, {
        parts: [...DRAWER_GIFT_36021001.parts],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: 0,
    });
    return {
        ...result,
        bleed: bleedMm,
        dxfBleed: true,
        bleedPath: bleedPaths.filter(Boolean).join(' '),
        partPaths,
        chipboard,
    };
}
