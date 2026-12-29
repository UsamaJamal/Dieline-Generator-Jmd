import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, round, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';
import { lidBaseTrayBoard, mirrored, tangentAngle } from './rigid-lid-base';
import { sheetGrid } from './sheetGrid';

/**
 * Rigid box with lid, from Pacdora's 366012 (docs/pacdora-reverse-engineering/rigid-box-with-lid-366012.md):
 * a board tray and a shallow board lid that lifts off it, each one piece of board under its own wrapping paper.
 * Four loose pieces: the tray's board, its wrap, the lid's board and its wrap.
 *
 * Inputs are Pacdora's manufacture size: the tray's floor board, L × W, and its walls' height H (the inside of the
 * tray). Every piece is a formula in L, W, H and the board's thickness t; nothing is kept per size or per thickness.
 */

/**
 * The lid's wall is a third of what the tray is higher than 15 mm, to the whole millimetre, and never under 20 mm:
 * 20 at 20 to 70 high, then 25, 33, 38, 39 and 45 at 90, 114, 130, 131 and 150 (Pacdora's drawing at each).
 */
const LID_FROM = 15;
const LID_SHARE = 3;
const LID_MIN = 20;
/** The lid's top board is this much longer and wider than the tray is outside (mm). */
const LID_PLAY = 1.8;
/** A wrap's face is this much longer and wider than its board tray is outside (mm); its strip over a board's edge is the board and this, to the tenth below. */
const PAPER = 0.15;
/** A wrap's wall is higher than its board's wall: the tray's by 0.43 + (√2 − 1)·t, to the hundredth; the lid's by 0.475 + (√2 − 1)·t, to the tenth (52 boards from 0.52 to 4.95 mm leave 0.4725 to 0.4766 for the 0.475; 29 December 2026). */
const WALL_OVER = { base: { fixed: 0.43, perBoard: Math.SQRT2 - 1 }, lid: { fixed: 0.475, perBoard: Math.SQRT2 - 1 } };
/**
 * The wrap turns this far in over the edge (mm): 20 on a box 200 mm long or longer, 15 on a shorter one (15 at 80 to
 * 199 long, 20 at 200 to 320), and never more than half the tray's height or half its width, to the whole millimetre
 * below (10, 12, 16 and 17 at 20, 25, 33 and 35 high; 15 at 208 × 30 × 40, 29 December 2026). Both wraps turn in the same.
 * A corner ear goes as far round the corner onto the next wall, and its foot is half that up from the corner.
 */
const TURN = { long: 20, short: 15, longFrom: 200 };
export function boxWithLidTurnIn(L: number, H: number, W = Infinity): number {
    return Math.min(L >= TURN.longFrom - 1e-9 ? TURN.long : TURN.short, Math.floor(Math.min(H, W) / 2 + 1e-9));
}
/** Print bleed round the papers (mm). */
const BLEED = 3;
/** A round relief is drawn as this many straight pieces. */
const ARC_STEPS = 32;

/**
 * The wrap's small cuts, which follow the board's thickness. Read on Pacdora's drawing at 0.5, 0.7, 1, 1.2, 1.5, 1.8,
 * 1.9, 2, 2.2, 2.5, 2.9, 3, 3.5, 4 and 5 mm (25 December 2026), and at 100 more boards between them from 0.51 to 4.95 mm
 * by the drawing's sizes and summed lines (29 December 2026).
 */
export function boxWithLidReliefs(t: number) {
    // To the tenth of a millimetre as Pacdora rounds, down after a share: that alone gives every half-way board read, 1.25 and
    // 2.75 mm down and 0.85 and 3.25 up (20 of them, 29 December 2026). The order of the sum matters: keep it.
    const edge = round(Math.floor((t + PAPER) / 0.1) * 0.1, 1);
    // The round reliefs' radius: 0.5 up to 1.5 mm board, 1 at 2 mm, 1.5 from 3 mm.
    const radius = clamp(t - 1, 0.5, 1.5);
    return {
        edge,
        radius,
        /** The corner relief ends this far from the face's corner. */
        gap: Math.min(0.7, t),
        /** Half the slot between an ear's turn-in and the wall's: 1.5 up to 1.9 mm board, 2 from 2 mm. */
        slot: t < 2 ? 1.5 : 2,
        /**
         * The slot's round end is this far over the wall's top crease: the radius, but on thin board less: 0.3 up to 0.6 mm,
         * 0.4 from 0.61 to 0.74, 0.5 from 0.75 (24 boards read, 29 December 2026).
         */
        sink: t >= 0.75 - 1e-9 ? radius : t > 0.6 + 1e-9 ? 0.4 : 0.3,
        /** A side wall's turn-in steps in by this, over the edge strip: a quarter of the board up to 1 mm, 0.5 up to 2.9, 1 at 3 to 4, 1.5 at 5. */
        taper: t <= 1 ? t / 4 : t < 3 ? 0.5 : t < 5 ? 1 : 1.5,
    };
}

/** One tray: its board's floor and wall, and its wrap's face and wall. */
type Tray = { length: number; width: number; wall: number; wrap: { length: number; width: number; wall: number } };

export type BoxWithLidSizes = {
    L: number;
    W: number;
    H: number;
    board: number;
    base: Tray;
    lid: Tray;
    /** Both wraps' turn-in, which is also their corner ears' width. */
    turnIn: number;
    /** The shut box outside, as Pacdora's Info gives it. */
    outer: { length: number; width: number; depth: number };
};

/**
 * The lid wrap's face: two boards and the play round the size, two boards and the paper round that, up to the hundredth.
 * Summed in this order it is 0.01 mm longer at 130 (143.96 in 3 mm board) and at 200.02, and not at 110, 130.17, 189, 279,
 * 500 or 1000, as Pacdora draws all of them (232 lengths, 29 December 2026). Keep the order.
 */
const lidFace = (size: number, board: number) => round(Math.ceil((2 * board + LID_PLAY + size + 2 * board + PAPER) / 0.01) * 0.01, 2);

export function boxWithLidSizes(params: BoxParams): BoxWithLidSizes {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const lidWall = Math.max(LID_MIN, Math.round((H - LID_FROM) / LID_SHARE));
    const over = (rule: { fixed: number; perBoard: number }) => rule.fixed + rule.perBoard * board;
    // The tray's walls stand round its floor: it is two boards longer and wider outside.
    const base: Tray = {
        length: L,
        width: W,
        wall: H,
        wrap: { length: L + 2 * board + PAPER, width: W + 2 * board + PAPER, wall: round(H + over(WALL_OVER.base), 2) },
    };
    const [lidLength, lidWidth] = [L + 2 * board + LID_PLAY, W + 2 * board + LID_PLAY];
    const lid: Tray = {
        length: lidLength,
        width: lidWidth,
        wall: lidWall,
        wrap: { length: lidFace(L, board), width: lidFace(W, board), wall: round(lidWall + over(WALL_OVER.lid), 1) },
    };
    return {
        L, W, H, board, base, lid,
        turnIn: boxWithLidTurnIn(L, H, W),
        // The lid's top board lies on the tray's walls; three papers lie between and over them.
        outer: { length: lid.wrap.length, width: lid.wrap.width, depth: H + 2 * board + 3 * PAPER },
    };
}

type Seg = { a: Pt; b: Pt };
/** One piece, from its cut outline's top left corner. */
type Sheet = { part: DesignPartKey; name: string; panels: Panel[]; cut: Pt[][]; slits: Seg[]; creases: Seg[]; bleed?: Pt[] };

const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });

/** Points round (c, r) from angle a0 to a1 (radians; the sheet's y runs down). */
function arcPoints(c: Pt, r: number, a0: number, a1: number): Pt[] {
    return Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / ARC_STEPS;
        return pt(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
    });
}

/**
 * A tray's board (Pacdora's "hard board paper"): the floor (or top) with a wall on each side. The walls at the head and
 * the foot run a board past the floor at each end, over the ends of the side walls; a short cut frees them from those.
 */
function trayBoard(part: 'base' | 'lid', name: string, { length: A, width: B, wall: h }: Tray, t: number): Sheet {
    const [x0, x1, y0, y1] = [h, h + A, h, h + B];
    const outline = [
        pt(0, y0), pt(x0 - t, y0), pt(x0 - t, 0), pt(x1 + t, 0), pt(x1 + t, y0), pt(x1 + h, y0),
        pt(x1 + h, y1), pt(x1 + t, y1), pt(x1 + t, y1 + h), pt(x0 - t, y1 + h), pt(x0 - t, y1), pt(0, y1),
    ];
    return {
        part: `${part}-board`,
        name,
        cut: [outline],
        slits: [seg(x0, y0, x0 - t, y0), seg(x1, y0, x1 + t, y0), seg(x0, y1, x0 - t, y1), seg(x1, y1, x1 + t, y1)],
        creases: [seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x1, y1, x0, y1), seg(x0, y1, x0, y0)],
        panels: lidBaseTrayBoard(part, A, B, h, t),
    };
}

/**
 * A tray's wrap: the face in the middle, the head and foot walls above and below it with a corner ear at each end, the
 * side walls left and right; an edge strip and a turn-in beyond every wall. Drawn from the cut's top left corner.
 */
function trayWrap(part: 'base' | 'lid', name: string, { wrap }: Tray, t: number, T: number): Sheet {
    const { length: A, width: B, wall: h } = wrap;
    const { edge: e, radius: r, gap: g, slot: n, sink: m, taper: q } = boxWithLidReliefs(t);
    const EAR = { width: T, drop: T / 2 };
    // The face's corner, the same across and down: turn-in, edge strip, wall.
    const O = T + e + h;
    const [X1, Y1] = [O + A, O + B];
    const [width, height] = [2 * O + A, 2 * O + B];
    const top = T + e;

    // The round relief where a side wall, an ear and the face meet: from the side wall's edge round to the ear's slant.
    const reliefAt = pt(O - g - r, O);
    const earFoot = pt(O - EAR.width, O - EAR.drop);
    const relief = arcPoints(reliefAt, r, Math.PI / 2, tangentAngle(earFoot, reliefAt, r, 1));
    // The slot between the ear's turn-in and the wall's, on the corner line: its round end, and its sides from n out.
    const slotAt = pt(O, top - m - r);
    const slotStart = pt(O - n, slotAt.y - r);
    let touch = tangentAngle(slotStart, slotAt, r, -1);
    if (touch < 0) touch += 2 * Math.PI;
    const slotEnd = arcPoints(slotAt, r, touch, Math.PI - touch);
    // Where the slot's side crosses the edge crease. Pacdora draws it there even when that is past the side's end.
    const cross = slotStart.x + ((T - slotStart.y) / (slotEnd[0].y - slotStart.y)) * (slotEnd[0].x - slotStart.x);
    const side = O + r;
    // Where a side wall's turn-in, stepping in, crosses its edge crease.
    const step = side + (q * (e - q)) / e;

    // A quarter of the outline, from the sheet's left edge to its top edge; the rest mirrors it.
    const quarter: Pt[] = [
        pt(0, side + q), pt(T - q, side + q), pt(T, step), pt(top - q, side), pt(top, side),
        ...relief,
        earFoot, pt(O - EAR.width, top), pt(O - EAR.width, T), pt(O - EAR.width, e),
        pt(O - n, e), slotStart, pt(cross, T), ...slotEnd, pt(2 * O - cross, T), pt(O + n, slotStart.y), pt(O + n, 0),
    ];
    // The bleed follows the outline without its reliefs and slots, each quarter moved straight out.
    const plain: Pt[] = [
        pt(0, side + q), pt(T - q, side + q), pt(T, step), pt(top - q, side), pt(top, side),
        pt(O - EAR.width, side), pt(O - EAR.width, e), pt(O + n, e), pt(O + n, 0),
    ].map((p) => pt(p.x - BLEED, p.y - BLEED));
    const across = (p: Pt) => pt(width - p.x, p.y);
    const down = (p: Pt) => pt(p.x, height - p.y);
    const whole = (part: Pt[]) => [...part, ...part.map(across).reverse(), ...part.map(across).map(down), ...part.map(down).reverse()];

    const both = (line: Seg): Seg[] => [line, { a: down(line.a), b: down(line.b) }];
    const creases: Seg[] = [
        // Round the face.
        seg(O, O, X1, O), seg(X1, O, X1, Y1), seg(X1, Y1, O, Y1), seg(O, Y1, O, O),
        // The head and foot walls: their top crease and their corners.
        ...both(seg(O, top, X1, top)), ...both(seg(X1, top, X1, O)), ...both(seg(O, O, O, top)),
        // Their edge strip, and the ears' two creases at each end.
        ...both(seg(2 * O - cross, T, width - 2 * O + cross, T)),
        ...both(seg(O - EAR.width, top, O, top)), ...both(seg(O - EAR.width, T, cross, T)),
        ...both(seg(X1, top, X1 + EAR.width, top)), ...both(seg(width - cross, T, X1 + EAR.width, T)),
        // The side walls: the wall's edge and the strip's.
        seg(X1 + h, side, X1 + h, height - side), seg(X1 + h + e, step, X1 + h + e, height - step),
        seg(top, height - side, top, side), seg(T, height - step, T, step),
    ];

    const id = (key: string) => `${part}-${key}`;
    const label = (text: string) => `${part === 'lid' ? 'Lid' : 'Base'} ${text}`;
    const face = id(part === 'lid' ? 'top' : 'bottom');
    const fold = (key: string, text: string, polygon: Pt[], a: Pt, b: Pt, parentId: string, more: Partial<Panel> = {}): Panel => ({
        ...{ id: id(key), name: label(text), polygon, hinge: hinge(a, b), parentId, foldAngle: 90, side: 'outside', part },
        ...more,
    });
    const paper = { foldAngle: 180, side: 'inside' } as const;
    const tip = pt(O - g, O);
    // The slot's left side, from its round end's lowest point up to where it runs straight.
    const slotLeft = slotEnd.slice(0, ARC_STEPS / 2 + 1).reverse();
    const slotRight = slotLeft.map((p) => pt(2 * O - p.x, p.y)).reverse();

    const back = fold('back', 'Back', rect(O, top, A, h), pt(O, O), pt(X1, O), face);
    const left = fold('left', 'Left', [
        pt(O, O), pt(O, Y1),
        ...arcPoints(pt(reliefAt.x, Y1), r, 0, -Math.PI / 2), pt(top, Y1 - r), pt(top, side),
        ...arcPoints(reliefAt, r, Math.PI / 2, 0),
    ], pt(O, O), pt(O, Y1), face, {
        // Paper goes on round the corner between the side wall and the ear: no cut there.
        bends: [{ a: pt(O, O), b: tip }, { a: pt(O, Y1), b: pt(tip.x, Y1) }],
    });
    const backTurnIn = fold('turnin-back', 'Turn-in back', [
        pt(O, top), pt(X1, top),
        // The slot on the corner line at the far end: its left side, from the round end up.
        ...slotLeft.map((p) => pt(p.x + A, p.y)), pt(X1 - n, slotStart.y), pt(X1 - n, 0),
        pt(O + n, 0), pt(O + n, slotStart.y), ...slotRight,
    ], pt(O, top), pt(X1, top), back.id, {
        ...paper,
        // Over the edge and down the inside of the wall: one turn in 3D, the edge crease drawn.
        creases: [seg(2 * O - cross, T, width - 2 * O + cross, T)],
        // Below the slot's round end the paper is whole, ear to turn-in.
        bends: [{ a: pt(O, top), b: slotLeft[0] }, { a: pt(X1, top), b: pt(X1, slotLeft[0].y) }],
    });
    const leftTurnIn = fold('turnin-left', 'Turn-in left', [
        pt(top, side), pt(top, height - side), pt(top - q, height - side), pt(T - q, height - side - q),
        pt(0, height - side - q), pt(0, side + q), pt(T - q, side + q), pt(top - q, side),
    ], pt(top, side), pt(top, height - side), left.id, { ...paper, creases: [seg(T, step, T, height - step)] });
    const ear = fold('ear-back-left', 'Corner ear back left', [
        pt(O, O), pt(O, top), pt(O - EAR.width, top), earFoot, ...arcPoints(reliefAt, r, tangentAngle(earFoot, reliefAt, r, 1), 0),
    ], pt(O, O), pt(O, top), back.id, { side: 'inside' });
    const earTab = fold('ear-back-left-tab', 'Corner ear back left turn-in', [
        pt(O, top), ...slotLeft, slotStart, pt(O - n, e), pt(O - EAR.width, e), pt(O - EAR.width, top),
    ], pt(O - EAR.width, top), pt(O, top), ear.id, { ...paper, creases: [seg(O - EAR.width, T, cross, T)] });

    const [midX, midY] = [width / 2, height / 2];
    const panels: Panel[] = [
        { id: face, name: label(part === 'lid' ? 'Top' : 'Bottom'), polygon: rect(O, O, A, B), foldAngle: 0, side: 'outside', part },
        back,
        mirrored(back, id('front'), label('Front'), face, null, midY),
        left,
        mirrored(left, id('right'), label('Right'), face, midX, null),
        backTurnIn,
        mirrored(backTurnIn, id('turnin-front'), label('Turn-in front'), id('front'), null, midY),
        leftTurnIn,
        mirrored(leftTurnIn, id('turnin-right'), label('Turn-in right'), id('right'), midX, null),
    ];
    const corners: [string, string, number | null, number | null][] = [
        ['back-left', 'back', null, null],
        ['back-right', 'back', midX, null],
        ['front-left', 'front', null, midY],
        ['front-right', 'front', midX, midY],
    ];
    for (const [key, wall, cx, cy] of corners) {
        const earId = id(`ear-${key}`);
        const text = key.replace('-', ' ');
        panels.push(mirrored(ear, earId, label(`Corner ear ${text}`), id(wall), cx, cy));
        panels.push(mirrored(earTab, `${earId}-tab`, label(`Corner ear ${text} turn-in`), earId, cx, cy));
    }
    return { part, name, cut: [whole(quarter)], slits: [], creases, bleed: whole(plain), panels };
}

/** The four pieces, in Pacdora's order, each from its own cut corner. */
export function boxWithLidSheets(s: BoxWithLidSizes): Sheet[] {
    return [
        trayBoard('base', 'Hard board paper of bottom box', s.base, s.board),
        trayWrap('base', 'Wrapping paper of bottom box', s.base, s.board, s.turnIn),
        trayBoard('lid', 'Hard board paper of top box', s.lid, s.board),
        trayWrap('lid', 'Wrapping paper of top box', s.lid, s.board, s.turnIn),
    ];
}

export const BOX_WITH_LID_PARTS = ['base-board', 'base', 'lid-board', 'lid'] as const;

const n = (v: number) => String(round(v, 4));
const closedPath = (outline: Pt[], dx: number, dy: number) => outline.map((q, i) => `${i ? 'L' : 'M'}${n(q.x + dx)} ${n(q.y + dy)}`).join(' ') + ' Z';
const linePath = ({ a, b }: Seg, dx: number, dy: number) => `M${n(a.x + dx)} ${n(a.y + dy)} L${n(b.x + dx)} ${n(b.y + dy)}`;
/** A piece's lines as paths, moved by (dx, dy). */
const paths = (sheet: Sheet, dx = 0, dy = 0) => ({
    cutPath: [...sheet.cut.map((outline) => closedPath(outline, dx, dy)), ...sheet.slits.map((line) => linePath(line, dx, dy))].join(' '),
    creasePaths: sheet.creases.map((line) => linePath(line, dx, dy)),
    bleedPath: sheet.bleed ? closedPath(sheet.bleed, dx, dy) : '',
});

export function generateRigidBoxWithLid(params: BoxParams): DielineResult {
    const s = boxWithLidSizes(params);
    const { L, W, H, base, lid, outer } = s;
    const sheets = boxWithLidSheets(s);
    const row = (from: number, to: number) => sheets.slice(from, to).map((sheet): [string, Panel[]] => [sheet.name, sheet.panels]);
    // Each board beside the paper that wraps it: the tray's above, the lid's below.
    const { panels, labels } = sheetGrid([row(0, 2), row(2, 4)]);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const result = buildDielineResult(panels, {
        parts: [...BOX_WITH_LID_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        // Pacdora's Info: the inside is the tray's floor and its walls' height.
        sizes: { inner: size(L, W, H), knife: size(L, W, H), outer: size(outer.length, outer.width, outer.depth), foldOffset: 0 },
    });
    // Every piece's own lines, as Pacdora draws them, set where the piece lies on the sheet.
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = sheets.map((sheet) => {
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        partPaths[sheet.part] = paths(sheet);
        return paths(sheet, at.minX, at.minY);
    });
    const piece = (part: ChipboardPiece['part'], name: string, tray: Tray): ChipboardPiece => ({
        part, name, width: round(tray.length + 2 * tray.wall, 2), height: round(tray.width + 2 * tray.wall, 2), quantity: 1,
    });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [piece('base-board', 'Base board (one piece)', base), piece('lid-board', 'Lid board (one piece)', lid)],
    };
}
