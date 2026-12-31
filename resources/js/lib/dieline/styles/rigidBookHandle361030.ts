import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, polygonsToPath, pt, rect, round, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { circle } from './options';
import { bookHandle361030Info } from './rigidBookHandle361030Info';
import { arcTo, bleedOf, faceOf, linePath, mirroredRun, movedPath, outlinePath, panelOf, quarterRound, seg, wallOf, type Sheet, type Step } from './rigidSquareDrawer36201102';
import { place, sheetGrid } from './sheetGrid';

/**
 * Book box with handle, from Pacdora's 361030 (docs/pacdora-reverse-engineering/rigid-book-handle-361030.md): a tray on the
 * bottom of a one-piece cover that goes round its back and over its top and shuts on its front with a flap, held by two
 * magnets, with a handle's slot cut through the flap. An inner cover, creased once, stands behind the tray's back wall and
 * lies over the tray on a support board. Ten sheets: every one is a formula in the manufacture size (L x W x H, the tray's
 * boards outside) and the board's thickness t; nothing is kept per size or per thickness.
 */

/** The paper over a board's edge is the board and this (mm). */
const EDGE_OVER = 0.1;
/** The wrap's corner ears: this far short of the face's corner, and this far from it, or the board if that is more (mm). */
const EAR_GAP = 0.15;
const EAR_FOOT = 2.5;
/** The cover's board is this much longer than the tray, and each face this much, and two boards, more than the tray's side there (mm). */
const COVER_LONG = 6;
const COVER_ROOM = 1.5;
/** The cover's wrap: this much past the board on each of its four edges; its turn-in with the strip over the board's edge is this and the board (mm). */
const COVER_OVER = 0.3;
const COVER_TURN = 18;
/** The side turn-ins slant in at this angle at their ends. */
const SLANT = Math.tan((10 * Math.PI) / 180);
/** The paper inside the cover: this much shorter than the board, starting this far down the flap and ending this far down the spine (mm). */
const PAPER_SHORT = 15.4;
const PAPER_START = 2.7;
const PAPER_SPINE = 30;
/** The magnets: their radius, and how far each stands from the end of its board (mm). */
const MAGNET = { radius: 7.5, inset: 27.5, up: 22.5, short: 90 };
/** The handle's slot is this long and half the flap high, this high at most; between the magnets it keeps this much room on each side of them (mm). */
const HANDLE = { length: 80, height: 30, clear: 7.5 };
/** The inner cover's boards are this much, and two boards, shorter than the tray; its lid this much narrower and its back this much lower (mm). */
const INNER_SHORT = 1.5;
const INNER_LID = 1.8;
const INNER_BACK = 1.2;
/** The paper inside it stops a board short of its edges, this much at most (mm). */
const INNER_MARGIN = 1.5;
/** The support board is this much, two boards and that margin lower than the tray (mm). */
const SUPPORT_LOW = 2.4;
/** The high box's wrap: its walls and faces are this much larger than the boards, the strip over the back this much shorter and this far in from the belt's front; the front's lining ends this far short of the wall's height (mm). */
const BELT = { most: 640, side: 0.3, front: 0.6, wall: 0.6, strip: 0.4, inset: 0.5, lining: 10, apart: 20 };
const TRAY_WRAP_NAME = 'Wrapping paper of interior box';
/** Print bleed round the papers (mm). */
const BLEED = 3;
const ROW_GAP = 75;
const EPS = 1e-9;

/** Whether Pacdora cuts the tray's wrap in two. */
const tallTray = (L: number, W: number, H: number) => H > 100 + EPS && L + 2 * W < BELT.most - EPS;

export type BookHandle361030Sizes = ReturnType<typeof bookHandle361030Sizes>;

export function bookHandle361030Sizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const flap = H + COVER_ROOM + 2 * board, top = W + COVER_ROOM + 2 * board;
    const length = L + COVER_LONG;
    const margin = Math.min(board, INNER_MARGIN);
    const radius = Math.min(HANDLE.height, flap / 2) / 2;
    const magnet = Math.min(MAGNET.up, H / 2);
    return {
        L, W, H, board,
        /** How far the tray's wrap turns in, and how wide its corner ears are. */
        turnIn: Math.min(L < 100 - EPS ? 15 : 20, Math.floor(H / 2 + EPS)),
        ear: Math.min(H < 150 - EPS ? 20 : 25, Math.floor(H / 2 + EPS)),
        tall: tallTray(L, W, H),
        /** A magnet's middle above the tray's floor, and from the flap's edge. */
        magnet, seat: magnet - 1,
        /** The two magnets' middles from the tray's left end. Up to L 90 the second lies against the first (90 and 90.1 read). */
        magnets: [MAGNET.inset, L > MAGNET.short + EPS ? L - MAGNET.inset : MAGNET.inset + 2 * MAGNET.radius],
        cover: { length, flap, top, spine: flap, bottom: top },
        /** The handle's slot: its length, its rounds and its middle from the flap's edge. */
        handle: { length: Math.min(HANDLE.length, Math.max(0, length - 2 * (MAGNET.inset + MAGNET.radius + HANDLE.clear))), radius, middle: (flap - board) / 2 },
        inner: { length: L - INNER_SHORT - 2 * board, lid: W - INNER_LID - 2 * board, back: H - INNER_BACK - board, margin },
        support: H - SUPPORT_LOW - 2 * board - margin,
    };
}
type Sizes = BookHandle361030Sizes;

/** The strip of paper over a board's edge: the board in tenths, as the floating division rounds it (0.6 at 0.55, but 0.9 at 0.95 and 1.4 at 1.45), and 0.1. */
const overEdge = (t: number) => round(Math.round(t / 0.1) * 0.1 + EDGE_OVER, 3);
/** The wall of the tray's one-piece wrap: 36201102's, with its 32.2 at exactly 32 high (see `wallOf` and the document). */
export const trayWall = wallOf;

/** The tray wrap's small cuts, which follow the board. */
export function bookHandle361030Reliefs(t: number) {
    const edge = overEdge(t);
    /** A side wall's edge lies this far inside the face's corner. */
    const step = t >= 3 - EPS ? 1 : t >= 1 - EPS ? 0.5 : 0;
    /** The turn-ins' round corners. */
    const radius = Math.max(0.5, Math.min(t, Math.round(1.6 * t + EPS) / 2));
    /** The cut up the corner line from a wall's top. */
    const nick = t >= 5 - EPS ? 1.5 : Math.max(step, Math.min(0.5, Math.floor(t * 5 + 1e-6) / 10));
    const front = Math.min(radius, edge - nick);
    return { edge, step, radius, nick, front, straight: edge - front };
}

export const from = (start: number, sizes: number[]) => sizes.reduce((at, size) => [...at, at[at.length - 1] + size], [start]);

/** A sheet whose bleed may run round more than one piece. */
export type BookSheet = Omit<Sheet, 'bleed'> & { bleed: Pt[][] };

/** Where a sheet's cut starts on Pacdora's page counts for its bleed: the outline turned to start at `from`. */
export const startingAt = (steps: Step[], from: number): Step[] => [...steps.slice(from), ...steps.slice(0, from)];
const circlePath = (x: number, y: number, r: number) => outlinePath([pt(x, y - r), arcTo(x, y + r, r, 1), arcTo(x, y - r, r, 1)]);
/** The handle's slot about (x, y). Pacdora keeps the order of its points on a short box, where its two rounds cross. */
const slotPath = ({ length, radius: r }: Sizes['handle'], x: number, y: number) => {
    const half = length / 2 - r;
    return outlinePath([pt(x - half, y - r), pt(x + half, y - r), arcTo(x + half, y + r, r, 1), pt(x - half, y + r), arcTo(x - half, y - r, r, 1)]);
};
/** The slot as the 3D view cuts it out. */
const slotShape = ({ length, radius: r }: Sizes['handle'], x: number, y: number): Pt[] => {
    const half = Math.max(0, length / 2 - r);
    const end = (sign: 1 | -1) => Array.from({ length: 13 }, (_, i) => {
        const angle = sign * (-Math.PI / 2 + (Math.PI * i) / 12);
        return pt(x + sign * (half + r * Math.cos(angle)), y + r * Math.sin(angle));
    });
    return [...end(1), ...end(-1)];
};
export const fold = (part: DesignPartKey, id: string, name: string, polygon: Pt[], a: Pt, b: Pt, parentId: string, foldAngle = 90, more: Partial<Panel> = {}): Panel =>
    panelOf(part, id, name, polygon, { hinge: hinge(a, b), parentId, foldAngle, ...more });

/** The tray's board: a floor with a wall on each side, its corners cut off at half the wall; the corner squares hang on two nicks each. The magnets' seats in the front wall. */
export function trayBoard({ L, W, H, board: t, magnet, magnets }: Pick<Sizes, 'L' | 'W' | 'H' | 'board' | 'magnet' | 'magnets'>): BookSheet {
    const part: DesignPartKey = 'base-board';
    const [x1, y1, width, height] = [H + L, H + W, L + 2 * H, W + 2 * H];
    const half = H / 2, nick = Math.min(2 * t, 4, H / 4);
    const outline = [pt(0, half), pt(half, 0), pt(width - half, 0), pt(width, half), pt(width, height - half), pt(width - half, height), pt(half, height), pt(0, height - half)];
    const slits = [H, x1].flatMap((x) => [H, y1].flatMap((y) => {
        const [ex, ey] = [x === H ? 0 : width, y === H ? 0 : height];
        const [sx, sy] = [x === H ? 1 : -1, y === H ? 1 : -1];
        return [seg(x, y, x, ey + sy * 2 * nick), seg(x, ey + sy * nick, x, ey), seg(x, y, ex + sx * 2 * nick, y), seg(ex + sx * nick, y, ex, y)];
    }));
    const seats = magnets.map((x) => H + x);
    const wall = (id: string, polygon: Pt[], a: Pt, b: Pt, more: Partial<Panel> = {}) => fold(part, `base-board-${id}`, `Tray board ${id}`, polygon, a, b, 'base-board-floor', 90, more);
    const corner = (id: string, name: string, x: number, y: number, sx: 1 | -1, sy: 1 | -1) => panelOf(part, `base-board-corner-${id}`, `Tray board corner ${name}`,
        [pt(x, y), pt(x + sx * H, y), pt(x + sx * H, y + sy * half), pt(x + sx * half, y + sy * H), pt(x, y + sy * H)]);
    return {
        part, name: 'Hard board paper of interior box', slits, bleed: [],
        outlines: [polygonsToPath([outline]), ...seats.map((x) => circlePath(x, y1 + magnet, MAGNET.radius))],
        creases: [seg(H, H, x1, H), seg(x1, H, x1, y1), seg(x1, y1, H, y1), seg(H, y1, H, H)],
        panels: [
            panelOf(part, 'base-board-floor', 'Tray board floor', rect(H, H, L, W)),
            wall('back', rect(H, 0, L, H), pt(H, H), pt(x1, H)),
            wall('front', rect(H, y1, L, H), pt(H, y1), pt(x1, y1), { holes: seats.map((x) => circle(x, y1 + magnet, MAGNET.radius)) }),
            wall('left', rect(0, H, H, W), pt(H, H), pt(H, y1)),
            wall('right', rect(x1, H, H, W), pt(x1, H), pt(x1, y1)),
            corner('back-left', 'back left', H, H, -1, -1), corner('back-right', 'back right', x1, H, 1, -1),
            corner('front-left', 'front left', H, y1, -1, 1), corner('front-right', 'front right', x1, y1, 1, 1),
        ],
    };
}

/** The tray's wrap: the face, four walls, a strip over each wall's edge and a turn-in down its inside; an ear at each end of the back and front walls. */
function trayWrap({ L, W, H, board: t, turnIn: T, ear: E }: Sizes): BookSheet {
    const part: DesignPartKey = 'base';
    const [A, B, h, d] = [faceOf(L), faceOf(W), trayWall(H), Math.max(EAR_FOOT, t)];
    const { edge: e, step: s, radius: r, front: q, straight: a, nick: v } = bookHandle361030Reliefs(t);
    const top = T + e, O = top + h;
    const [X, Y, width, height] = [O + A, O + B, 2 * O + A, 2 * O + B];
    const mx = (p: Pt) => pt(width - p.x, p.y), my = (p: Pt) => pt(p.x, height - p.y);
    // One corner of the sheet, from the left turn-in's free edge round to the back one's.
    const quarter: Step[] = [
        pt(0, O + s + r), pt(T, O + s + r), arcTo(T + r, O + s, r, 1),
        pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O), pt(O - EAR_GAP - d, O - d), pt(O - E, O - d), pt(O - E, top),
        pt(O - t, top - t), pt(O, top - v), pt(O, top - a), arcTo(O + q, T, q, 1), pt(O + r, T), pt(O + r, 0),
    ];
    const upper = [...quarter, ...mirroredRun(quarter, mx)];
    const outline = [pt(top, O + s), ...startingAt([...upper, ...mirroredRun(upper, my)], 3)];
    // Under a 0.95 mm board Pacdora's bleed takes the round it starts and ends on by its middle only.
    const half = r * (1 - Math.SQRT1_2);
    const bleed = t < 0.95 - EPS ? bleedOf([...outline.slice(1, -1), pt(T + half, O + s + half)]) : bleedOf(outline.slice(1), { startToo: true });
    // A crease and its picture on the other sides or corners.
    const both = (line: { a: Pt; b: Pt }, flip: (p: Pt) => Pt) => [line, { a: flip(line.a), b: flip(line.b) }];
    const creases = [
        seg(O, O, X, O), seg(X, O, X, Y), seg(X, Y, O, Y), seg(O, Y, O, O),
        ...[seg(O, O, O, top), seg(O, top, X, top), seg(X, top, X, O), seg(O + r, T, X - r, T)].flatMap((line) => both(line, my)),
        ...[seg(top, O + s, top, Y - s), seg(T, O + s + r, T, Y - s - r)].flatMap((line) => both(line, mx)),
        ...[seg(O - E, top, O, top), seg(O, top - v, O, top)].flatMap((line) => both(line, mx).flatMap((half) => both(half, my))),
    ];
    const side = quarterRound(T, O + s, r);
    const back = quarterRound(T, O, q).map(({ x, y }) => pt(y, x));
    const inside = { side: 'inside' as const };
    const walls = [
        fold(part, 'base-back', 'Tray back', rect(O, top, A, h), pt(O, O), pt(X, O), 'base-bottom'),
        fold(part, 'base-lining-back', 'Tray turn-in back', [pt(O, top), ...back, pt(O + r, T), pt(O + r, 0), pt(X - r, 0), pt(X - r, T), ...[...back].reverse().map(mx), pt(X, top)], pt(O, top), pt(X, top), 'base-back', 180, inside),
        fold(part, 'base-left', 'Tray left', [pt(O, O), pt(O, Y), pt(O - EAR_GAP, Y), pt(O - EAR_GAP - s, Y - s), pt(top, Y - s), pt(top, O + s), pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O)], pt(O, O), pt(O, Y), 'base-bottom'),
        fold(part, 'base-lining-left', 'Tray turn-in left', [pt(top, O + s), pt(top, Y - s), ...side.map(my), pt(0, Y - s - r), pt(0, O + s + r), ...[...side].reverse()], pt(top, O + s), pt(top, Y - s), 'base-left', 180, inside),
        fold(part, 'base-ear-back-left', 'Tray corner ear back left', [pt(O, O), pt(O, top), pt(O - E, top), pt(O - E, O - d), pt(O - EAR_GAP - d, O - d), pt(O - EAR_GAP, O)], pt(O, O), pt(O, top), 'base-back', 90, inside),
        fold(part, 'base-ear-back-left-tab', 'Tray corner ear back left rim', [pt(O - E, top), pt(O - t, top - t), pt(O, top - v), pt(O, top)], pt(O - E, top), pt(O, top), 'base-ear-back-left', 90, inside),
    ];
    const mirror = (panel: Panel, flip: (p: Pt) => Pt, from: string, to: string): Panel => ({
        ...panel, id: panel.id.replace(from, to), name: panel.name.replace(from, to), polygon: panel.polygon.map(flip).reverse(),
        parentId: panel.parentId?.replace(from, to), hinge: panel.hinge && hinge(flip(panel.hinge.a), flip(panel.hinge.b)),
    });
    const right = walls.filter(({ id }) => id.includes('left')).map((panel) => mirror(panel, mx, 'left', 'right'));
    const front = [...walls, ...right].filter(({ id }) => id.includes('back')).map((panel) => mirror(panel, my, 'back', 'front'));
    return {
        part, name: TRAY_WRAP_NAME, outlines: [outlinePath(outline)], slits: [], creases, bleed: [bleed],
        panels: [panelOf(part, 'base-bottom', 'Tray bottom', rect(O, O, A, B)), ...walls, ...right, ...front],
    };
}

/**
 * The tray's wrap on a high box, cut in two: a belt round the front and the two sides, with an ear at each end for the
 * back, and a strip over the back wall. The front's turn-in lines its wall almost to the floor; the others are short.
 */
function tallTrayWrap({ L, W, H, board: t, turnIn: T, ear: E }: Sizes): BookSheet {
    const part: DesignPartKey = 'base';
    const { edge: e, nick: v } = bookHandle361030Reliefs(t);
    const [side, front, h, strip] = [W + BELT.side, L + BELT.front, H + BELT.wall, L - BELT.strip];
    const F = Math.min(20, W / 4);
    // Down the belt: the front's lining, the strip over the boards' edge, the walls and the turn-ins under the floor.
    const Q = H - BELT.lining, top = Q + e, foot = top + h, end = foot + T;
    const [O, X1, X2, X3, X4] = from(E, [side, front, side, E]);
    const round_ = Q + v - t, half = Math.sqrt(t * t - (t - v) * (t - v)), slanted = E * SLANT;
    /** The gap between two turn-ins: down one side, round, and up the other to `next`. */
    const gap = (x: number, next: number): Step[] => [pt(x - t, round_), arcTo(x + t, round_, t, 0), pt(x + t, next)];
    const feet = (a: number, b: number) => [pt(b, foot), pt(b - T, end), pt(a + T, end)];
    const belt: Step[] = [
        pt(0, top), pt(0, top - T), pt(O - t, top - T), ...gap(O, Q - T), pt(X1 - t, Q - T), ...gap(X1, 0), pt(X2 - t, 0),
        ...gap(X2, Q - T), pt(X3 - t, Q - T), ...gap(X3, top - T), pt(X4, top - T), pt(X4, foot - slanted),
        ...feet(X2, X3), ...feet(X1, X2), ...feet(O, X1), pt(O, foot), pt(0, foot - slanted),
    ];
    const [b0, b1] = [X1 + BELT.inset, X1 + BELT.inset + strip];
    const [y0, y1, y2, y3] = from(end + BELT.apart, [F, h, e]);
    const back: Step[] = [
        pt(b0, y1), pt(b0 + F, y0), pt(b1 - F, y0), pt(b1, y1), pt(b1, y3 - v), arcTo(b1 - t, y3 - v + t, t, 0),
        pt(b1 - t, y3 + T), pt(b0 + t, y3 + T), pt(b0 + t, y3 - v + t), arcTo(b0, y3 - v, t, 0),
    ];
    const creases = [
        ...[[O, X1], [X1, X2], [X2, X3]].flatMap(([a, b]) => [seg(a, top, b, top), seg(a, foot, b, foot), seg(a + half, Q, b - half, Q)]),
        ...[O, X1, X2, X3].map((x) => seg(x, top, x, foot)),
        seg(0, top, O, top), seg(0, Q, O - half, Q), seg(X3, top, X4, top), seg(X3 + half, Q, X4, Q),
        seg(b0, y1, b1, y1), seg(b0, y2, b1, y2), seg(b0 + half, y3, b1 - half, y3),
    ];
    const inside = { side: 'inside' as const };
    const wall = (key: 'front' | 'left' | 'right', a: number, b: number, deep: number): Panel[] => [
        key === 'front' ? panelOf(part, 'base-front', 'Tray front', rect(a, top, b - a, h))
            : fold(part, `base-${key}`, `Tray ${key}`, rect(a, top, b - a, h), pt(key === 'left' ? b : a, top), pt(key === 'left' ? b : a, foot), 'base-front'),
        fold(part, `base-rim-${key}`, `Tray edge ${key}`, rect(a, Q, b - a, e), pt(a, top), pt(b, top), `base-${key}`, 90, inside),
        fold(part, `base-turnin-${key}`, `Tray turn-in ${key}`, rect(a + t, Q - deep, b - a - 2 * t, deep), pt(a + t, Q), pt(b - t, Q), `base-rim-${key}`, 90, inside),
        fold(part, `base-turnin-foot-${key}`, `Tray foot ${key}`, [pt(a, foot), pt(b, foot), pt(b - T, end), pt(a + T, end)], pt(a, foot), pt(b, foot), `base-${key}`, 90, inside),
    ];
    const ear = (key: 'left' | 'right', x: number, out: number): Panel =>
        fold(part, `base-ear-${key}`, `Tray corner ear ${key}`, [pt(x, top - T), pt(x, foot), pt(out, foot - slanted), pt(out, top - T)], pt(x, top), pt(x, foot), `base-${key}`, 90, inside);
    return {
        part, name: TRAY_WRAP_NAME, creases, outlines: [outlinePath(belt), outlinePath(back)],
        slits: [O, X1, X2, X3].map((x) => seg(x, top, x, Q + v)), bleed: [bleedOf(belt, { fine: 0 }), bleedOf(back)],
        panels: [
            ...wall('front', X1, X2, Q), ...wall('left', O, X1, T), ...wall('right', X2, X3, T), ear('left', O, 0), ear('right', X3, X4),
            panelOf(part, 'back-strip', 'Tray back', rect(b0, y1, strip, h)),
            fold(part, 'back-strip-turnin-foot', 'Tray foot back', [pt(b0, y1), pt(b0 + F, y0), pt(b1 - F, y0), pt(b1, y1)], pt(b0, y1), pt(b1, y1), 'back-strip', 90, inside),
            fold(part, 'back-strip-rim', 'Tray edge back', rect(b0, y2, strip, e), pt(b0, y2), pt(b1, y2), 'back-strip', 90, inside),
            fold(part, 'back-strip-turnin', 'Tray turn-in back', rect(b0 + t, y3, strip - 2 * t, T), pt(b0 + t, y3), pt(b1 - t, y3), 'back-strip-rim', 90, inside),
        ],
    };
}

const COVER_FACES = ['flap', 'top', 'spine', 'bottom'] as const;
/** The cover's faces down a sheet from `y`: each hangs on the next, the bottom is the root. */
export function coverFaces(part: DesignPartKey, name: string, x: number, width: number, ys: number[], holes: Pt[][]): Panel[] {
    return COVER_FACES.map((key, i) => {
        const face = rect(x, ys[i], width, ys[i + 1] - ys[i]);
        const more = key === 'flap' ? { holes } : {};
        return key === 'bottom' ? panelOf(part, `${part}-bottom`, `${name} bottom`, face)
            : fold(part, `${part}-${key}`, `${name} ${key === 'flap' ? 'front flap' : key}`, face, pt(x, ys[i + 1]), pt(x + width, ys[i + 1]), `${part}-${COVER_FACES[i + 1]}`, 90, more);
    });
}

/** The cover's board: flap, top, spine and bottom, with the handle's slot and half of each magnet's round in the flap. */
function coverBoard({ cover, handle, seat, magnets }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid-board';
    const { length: A, flap, top, spine, bottom } = cover;
    const ys = from(0, [flap, top, spine, bottom]);
    const r = MAGNET.radius;
    // The board is 3 longer at each end; Pacdora moves the second mark by it and not the first.
    const marks = [magnets[0], magnets[1] + COVER_LONG / 2].map((x) => `M${round(x - r, 5)} ${round(seat, 5)} A${r} ${r} 0 0 0 ${round(x + r, 5)} ${round(seat, 5)}`);
    return {
        part, name: 'Hard board paper of cover box', slits: [], bleed: [],
        outlines: [polygonsToPath([rect(0, 0, A, ys[4])]), ...marks, slotPath(handle, A / 2, handle.middle)],
        creases: [ys[3], ys[2], ys[1]].map((y) => seg(0, y, A, y)),
        panels: coverFaces(part, 'Cover board', 0, A, ys, [slotShape(handle, A / 2, handle.middle)]),
    };
}

/** The cover's wrap: its four faces and, on every side, a strip over the board's edge and a turn-in. The front one is cut back, or let out, along the handle, so that it ends a millimetre short of it. */
function coverWrap({ cover, board: t, handle }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid';
    const e = overEdge(t), C = COVER_TURN + t - e, slant = C * SLANT;
    const middle = handle.middle + COVER_OVER / 2;
    const tab = Math.max(0, Math.min(C + e, middle - handle.radius - 1));
    const E = Math.max(C, handle.length > 0 ? tab : 0);
    const w = cover.length + 2 * COVER_OVER;
    const [x1, x2, x3, x4, x5] = [C, C + e, C + e + w, C + 2 * e + w, 2 * C + 2 * e + w];
    const ys = from(E + e, [cover.flap + COVER_OVER, cover.top, cover.spine, cover.bottom + COVER_OVER]);
    const [y0, y1, y2, y3, y4] = ys;
    const out = y4 + e + C;
    const cx = (x2 + x3) / 2, half = handle.length / 2;
    const outline: Pt[] = [
        pt(x1, y0), pt(x2, E), pt(x2 + C, E - C), pt(cx - half, E - C), pt(cx - half, E - tab), pt(cx + half, E - tab), pt(cx + half, E - C),
        pt(x3 - C, E - C), pt(x3, E), pt(x4, y0), pt(x5, y0 + slant), pt(x5, y4 - slant), pt(x4, y4), pt(x3, y4 + e), pt(x3 - C, out),
        pt(x2 + C, out), pt(x2, y4 + e), pt(x1, y4), pt(0, y4 - slant), pt(0, y0 + slant),
    ];
    const creases = [
        ...ys.map((y) => seg(x2, y, x3, y)), seg(x2, E, x3, E), seg(x2, y4 + e, x3, y4 + e),
        ...[x2, x3].flatMap((x) => [seg(x, E, x, y0), seg(x, y4, x, y4 + e), ...[0, 1, 2, 3].map((i) => seg(x, ys[i], x, ys[i + 1]))]),
        ...[x1, x4].flatMap((x) => [0, 1, 2, 3].map((i) => seg(x, ys[i], x, ys[i + 1]))),
        ...ys.flatMap((y) => [seg(x1, y, x2, y), seg(x3, y, x4, y)]),
        ...[y1, y2, y3].flatMap((y) => [seg(0, y, x1, y), seg(x4, y, x5, y)]),
    ];
    const inside = { side: 'inside' as const };
    const sides = COVER_FACES.flatMap((key, i) => {
        const [a, b] = [ys[i], ys[i + 1]];
        const [upper, lower] = [i === 0 ? slant : 0, i === 3 ? slant : 0];
        const name = `Cover turn-in ${key}`;
        return [
            fold(part, `lid-turnin-${key}-left`, `${name} left`, [pt(x2, a), pt(x2, b), pt(x1, b), pt(0, b - lower), pt(0, a + upper), pt(x1, a)], pt(x2, a), pt(x2, b), `lid-${key}`, 180, inside),
            fold(part, `lid-turnin-${key}-right`, `${name} right`, [pt(x3, a), pt(x4, a), pt(x5, a + upper), pt(x5, b - lower), pt(x4, b), pt(x3, b)], pt(x3, a), pt(x3, b), `lid-${key}`, 180, inside),
        ];
    });
    return {
        part, name: 'Outside - Wrapping paper of cover box', slits: [], creases, bleed: [bleedOf(outline)],
        outlines: [outlinePath(outline), slotPath(handle, cx, y0 + middle)],
        panels: [
            ...coverFaces(part, 'Cover', x2, w, ys, [slotShape(handle, cx, y0 + middle)]),
            ...sides,
            fold(part, 'lid-turnin-front', 'Cover turn-in front', [pt(x2, y0), pt(x1, y0), ...outline.slice(1, 9), pt(x4, y0), pt(x3, y0)], pt(x2, y0), pt(x3, y0), 'lid-flap', 180, inside),
            fold(part, 'lid-turnin-end', 'Cover turn-in back', [pt(x2, y4), pt(x3, y4), pt(x4, y4), ...outline.slice(13, 17), pt(x1, y4)], pt(x2, y4), pt(x3, y4), 'lid-bottom', 180, inside),
        ],
    };
}

/** The paper inside the cover: over the flap, the top and a little of the spine, each fold in three creases for the board's thickness. */
function coverPaper({ cover, board: t, handle }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid-liner';
    const w = cover.length - PAPER_SHORT;
    const ys = from(0, [cover.flap - PAPER_START, cover.top, Math.min(PAPER_SPINE, cover.spine - t)]);
    const outline = rect(0, 0, w, ys[3]);
    const wide = t * Math.SQRT1_2;
    // Pacdora measures the slot from the paper's edge as from the wrap's.
    const middle = handle.middle + COVER_OVER / 2;
    const line = (y: number) => seg(0, y, w, y);
    return {
        part, name: 'Inside - Wrapping paper of cover box', slits: [], bleed: [bleedOf(outline)],
        outlines: [polygonsToPath([outline]), slotPath(handle, w / 2, middle)],
        creases: [ys[1], ys[2]].flatMap((y) => [line(y - wide), line(y + wide), line(y)]),
        panels: [
            panelOf(part, 'lid-liner-top', 'Cover paper top', rect(0, ys[1], w, ys[2] - ys[1])),
            fold(part, 'lid-liner-flap', 'Cover paper front flap', rect(0, 0, w, ys[1]), pt(0, ys[1]), pt(w, ys[1]), 'lid-liner-top', 90, { holes: [slotShape(handle, w / 2, middle)] }),
            fold(part, 'lid-liner-spine', 'Cover paper spine', rect(0, ys[2], w, ys[3] - ys[2]), pt(0, ys[2]), pt(w, ys[2]), 'lid-liner-top'),
        ],
    };
}

/** A plain rectangle of the inner cover: its lid, and its back below the one crease. */
function innerSheet(part: DesignPartKey, name: string, label: string, w: number, lid: number, back: number, paper: boolean): BookSheet {
    const outline = rect(0, 0, w, lid + back);
    return {
        part, name, outlines: [polygonsToPath([outline])], slits: [], creases: [seg(0, lid, w, lid)], bleed: paper ? [bleedOf(outline)] : [],
        panels: [
            panelOf(part, `${part}-lid`, `${label} lid`, rect(0, 0, w, lid)),
            fold(part, `${part}-back`, `${label} back`, rect(0, lid, w, back), pt(0, lid), pt(w, lid), `${part}-lid`),
        ],
    };
}

/** The wrap of the inner cover's or the support's board: turned in at the front and on both sides, cut level with the board at its foot. */
function openWrap(part: DesignPartKey, name: string, label: string, w: number, lid: number, back: number | null, t: number): BookSheet {
    const e = overEdge(t), C = COVER_TURN + t - e, slant = C * SLANT;
    const [x1, x2, x3, x4, x5, y0] = [C, C + e, C + e + w, C + 2 * e + w, 2 * C + 2 * e + w, C + e];
    const y1 = y0 + lid, end = y1 + (back ?? 0);
    const top = [pt(x1, y0), pt(x2 + C, 0), pt(x3 - C, 0), pt(x4, y0), pt(x5, y0 + slant)];
    // The inner cover's side turn-ins slant at the foot too; the support's run straight down.
    const outline = back === null ? [pt(0, end), pt(0, y0 + slant), ...top, pt(x5, end)] : [...top, pt(x5, end - slant), pt(x4, end), pt(x1, end), pt(0, end - slant), pt(0, y0 + slant)];
    const lines = (a: number, b: number) => [x1, x2, x3, x4].map((x) => seg(x, a, x, b));
    const strips = (y: number) => [seg(x1, y, x2, y), seg(x3, y, x4, y)];
    const inside = { side: 'inside' as const };
    const sides = (key: string, a: number, b: number, upper: number, lower: number) => [
        fold(part, `${part}-turnin-${key}-left`, `${label} turn-in ${key} left`, [pt(x2, a), pt(x2, b), pt(x1, b), pt(0, b - lower), pt(0, a + upper), pt(x1, a)], pt(x2, a), pt(x2, b), `${part}-${key}`, 180, inside),
        fold(part, `${part}-turnin-${key}-right`, `${label} turn-in ${key} right`, [pt(x3, a), pt(x4, a), pt(x5, a + upper), pt(x5, b - lower), pt(x4, b), pt(x3, b)], pt(x3, a), pt(x3, b), `${part}-${key}`, 180, inside),
    ];
    return {
        part, name, outlines: [outlinePath(outline)], slits: [], bleed: [bleedOf(outline)],
        creases: [
            seg(x2, y0, x3, y0), seg(x2, C, x3, C), seg(x2, C, x2, y0), seg(x3, C, x3, y0), ...strips(y0), ...strips(y1), ...lines(y0, y1),
            ...(back === null ? [] : [seg(x2, y1, x3, y1), seg(0, y1, x1, y1), seg(x4, y1, x5, y1), ...lines(y1, end)]),
        ],
        panels: [
            panelOf(part, `${part}-lid`, label, rect(x2, y0, w, lid)),
            fold(part, `${part}-turnin-front`, `${label} turn-in front`, [pt(x2, y0), pt(x1, y0), pt(x2, C), pt(x2 + C, 0), pt(x3 - C, 0), pt(x3, C), pt(x4, y0), pt(x3, y0)], pt(x2, y0), pt(x3, y0), `${part}-lid`, 180, inside),
            ...sides('lid', y0, y1, slant, 0),
            ...(back === null ? [] : [fold(part, `${part}-back`, `${label} back`, rect(x2, y1, w, back), pt(x2, y1), pt(x3, y1), `${part}-lid`), ...sides('back', y1, end, 0, slant)]),
        ],
    };
}

/** The support board, a plain rectangle. */
function supportBoard({ inner, support }: Sizes): BookSheet {
    const outline = rect(0, 0, inner.length, support);
    return { part: 'support-board', name: 'Interior support board', outlines: [polygonsToPath([outline])], slits: [], creases: [], bleed: [], panels: [panelOf('support-board', 'support-board-lid', 'Support board', outline)] };
}

export const BOOK_HANDLE_361030_PARTS = ['base-board', 'base', 'lid-board', 'lid', 'lid-liner', 'interior-board', 'interior-wrap', 'interior-liner', 'support-board', 'support-wrap'] as const;

/** The ten pieces, in Pacdora's order, each from its own cut corner. */
export function bookHandle361030Sheets(s: Sizes): BookSheet[] {
    const { inner, board: t } = s;
    const m = inner.margin;
    return [
        trayBoard(s), s.tall ? tallTrayWrap(s) : trayWrap(s), coverBoard(s), coverWrap(s), coverPaper(s),
        innerSheet('interior-board', 'Interior cover board', 'Inner cover board', inner.length, inner.lid, inner.back, false),
        openWrap('interior-wrap', 'Outside - Wrapping paper of interior cover board', 'Inner cover', inner.length, inner.lid, inner.back, t),
        innerSheet('interior-liner', 'Inside - Wrapping paper of interior cover board', 'Inner cover paper', inner.length - 2 * m, inner.lid - m, inner.back - m, true),
        supportBoard(s),
        openWrap('support-wrap', 'Wrapping paper of interior support board', 'Support board wrap', inner.length, s.support, null, t),
    ];
}

export function generateRigidBookHandle361030(params: BoxParams): DielineResult {
    const s = bookHandle361030Sizes(params);
    const { L, W, H, board: t, cover, inner } = s;
    const sheets = bookHandle361030Sheets(s);
    const panels: Panel[] = [], labels: SheetLabel[] = [];
    let y = 0;
    // As on Pacdora's page: the tray, the cover, the inner cover and the support board, a row each.
    for (const row of [[0, 1], [2, 3, 4], [5, 6, 7], [8, 9]]) {
        const grid = sheetGrid([row.map((i): [string, Panel[]] => [sheets[i].name, sheets[i].panels])]);
        const area = bounds(grid.panels.map((panel) => panel.polygon));
        panels.push(...place(grid.panels, area.minX, area.minY + y));
        labels.push(...grid.labels.map((label) => ({ ...label, y: label.y + y })));
        y += area.height + ROW_GAP;
    }
    const result = buildDielineResult(panels, {
        parts: [...BOOK_HANDLE_361030_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        sizes: bookHandle361030Info(L, W, H, t),
    });
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const placed = sheets.map((sheet) => {
        const own = {
            cutPath: [...sheet.outlines, ...sheet.slits.map(linePath)].join(' '),
            creasePaths: sheet.creases.map(linePath),
            bleedPath: sheet.bleed.length ? polygonsToPath(sheet.bleed) : '',
        };
        partPaths[sheet.part] = own;
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        const move = (d: string) => movedPath(d, at.minX, at.minY);
        return { cutPath: move(own.cutPath), creasePaths: own.creasePaths.map(move), bleedPath: move(own.bleedPath) };
    });
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 2), height: round(height, 2), quantity: 1 });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [
            piece('base-board', 'Tray board (one piece)', L + 2 * H, W + 2 * H),
            piece('lid-board', 'Cover board (one piece)', cover.length, cover.flap + cover.top + cover.spine + cover.bottom),
            piece('interior-board', 'Inner cover board (one piece)', inner.length, inner.lid + inner.back),
            piece('support-board', 'Support board', inner.length, s.support),
        ],
    };
}
