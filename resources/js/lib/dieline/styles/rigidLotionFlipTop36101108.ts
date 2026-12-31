import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, polygonsToPath, pt, rect, round, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { coverFaces, fold, from, startingAt, trayBoard, trayWall, type BookSheet } from './rigidBookHandle361030';
import { lotionFlipTop36101108Info } from './rigidLotionFlipTop36101108Info';
import { arcTo, bleedOf, faceOf, linePath, mirroredRun, movedPath, outlinePath, panelOf, quarterRound, seg, type Seg, type Step } from './rigidSquareDrawer36201102';
import { place, sheetGrid } from './sheetGrid';

/**
 * Flip top body lotion box, from Pacdora's 36101108 (docs/pacdora-reverse-engineering/rigid-flip-top-lotion-36101108.md): a
 * tray on the bottom of a one-piece cover that goes round its back and over its top and shuts on its front with a flap, held
 * by one, two or three magnets. Six sheets: every one is a formula in the manufacture size (L x W x H, the tray's boards
 * outside) and the board's thickness t; nothing is kept per size or per thickness.
 */

/** The tray's turn-ins line its walls down to this above the floor's board, and go on over the floor by the tip, its corners cut at 45 degrees (mm). */
const FLOOR_PAPER = 0.15;
const FLOOR_TIP = 5;
/** The wrap's corner ears: this far short of the face's corner, and this far from it, or the board if that is more (mm). */
const EAR_GAP = 0.15;
const EAR_FOOT = 2.5;
/** The floor's paper is this much, and two boards, shorter and narrower than the floor (mm). */
const LINER_SHORT = 1;
/** The cover's board is this much longer than the tray; its flap is this much and a board more than the tray's height, its other faces this much and two boards more than the tray's side there (mm). */
const COVER_LONG = 6;
const FLAP_ROOM = 0.5;
const COVER_ROOM = 1.5;
/** The cover's wrap: this much past the board on each of its four edges; strip and turn-in together are this and the board, and no more than the tray's height and `low` at the ends (mm). */
const COVER_WRAP = { over: 0.3, reach: 30, low: 0.8 };
/** Turn-ins and ears slant in at this angle at their ends. */
const SLANT = Math.tan((10 * Math.PI) / 180);
/** The paper inside the cover: this much shorter than the board, starting this far down the flap and ending this far down the spine (mm). */
const PAPER_SHORT = 15.4;
const PAPER_START = 7.7;
const PAPER_SPINE = 30;
/** The magnets: their radius, how far the outer two stand from the ends of their board, and how far up the front wall (mm). */
const MAGNET = { radius: 7.5, inset: 27.5, up: 22.5 };
/** The high box's wrap, as on 361030: its walls and faces are this much larger than the boards, the strip over the back this much shorter and this far in from the belt's front (mm). */
const BELT = { most: 640, side: 0.3, front: 0.6, wall: 0.6, strip: 0.4, inset: 0.5, apart: 20, turnIn: 20 };
/** Between two turn-ins under the high box's floor the paper is cut in a round of a quarter of the board, at least this (mm). */
const FOOT_ROUND = 0.5;
/** Print bleed round the papers (mm). */
const BLEED = 3;
const ROW_GAP = 75;
const EPS = 1e-9;

export type LotionFlipTop36101108Sizes = ReturnType<typeof lotionFlipTop36101108Sizes>;

export function lotionFlipTop36101108Sizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const length = L + COVER_LONG, flap = H + FLAP_ROOM + board, top = W + COVER_ROOM + 2 * board, spine = H + COVER_ROOM + 2 * board;
    const count = L < 100 + EPS ? 1 : L < 160 - EPS ? 2 : 3;
    const inset = MAGNET.inset;
    return {
        L, W, H, board,
        lining: H - board - FLOOR_PAPER,
        ear: Math.min(H < 150 - EPS ? 20 : 25, Math.floor(H / 2 + EPS)),
        tall: H > 100 + EPS && L + 2 * W < BELT.most - EPS,
        /** The magnets' middles above the tray's floor, and from the tray's left end. */
        magnet: Math.min(MAGNET.up, H / 2),
        magnets: count === 1 ? [L / 2] : count === 2 ? [inset, L - inset] : [inset, L / 2, L - inset],
        /** Their marks on the cover's board. It is 3 longer at each end: Pacdora moves three to that, of two only the second, and one not. */
        marks: count === 1 ? [L / 2] : count === 2 ? [inset, L - inset + COVER_LONG / 2] : [inset, length / 2, length - inset],
        cover: { length, flap, top, spine, bottom: top },
    };
}
type Sizes = LotionFlipTop36101108Sizes;

/**
 * The paper over a board's edge: the board + 0.4 to the nearest tenth. On a board ending in a half tenth (0.55 to 4.95, each
 * was read) that goes up, 1.0 at 0.55 and 1.4 at 0.95, but down at 0.85, 1.15, 1.65, 2.15, 2.65 and 3.15; the digits of
 * this floating sum, cut off after the tenth, give all of them.
 */
const overEdge = (t: number) => Number(/^\d+(\.\d)?/.exec(String(t - 0.25 + 0.7))![0]);

/** The tray wrap's small cuts, which follow the board. */
export function lotionFlipTop36101108Reliefs(t: number) {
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

/**
 * For the bleed Pacdora takes a round in pieces of 18 degrees, and each of the two bends of a high wrap's corner in that
 * many and two more: 4 up to 36 degrees, 5 up to 54 and 6 beyond (read at 35.7 and 36.1, 53.9 and 55.2).
 */
const ARC_PIECES = Math.PI / 10;
const BEND_MORE = 2;
/** A round from `a` to `b`, clockwise, whose two radii differ, as points. */
function ovalPoints(a: Pt, b: Pt, rx: number, ry: number): Pt[] {
    const [x, y] = [(a.x - b.x) / 2, (a.y - b.y) / 2];
    const k = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x)));
    const [cx, cy] = [(a.x + b.x) / 2 + (k * rx * y) / ry, (a.y + b.y) / 2 - (k * ry * x) / rx];
    const at = (p: Pt) => Math.atan2((p.y - cy) / ry, (p.x - cx) / rx);
    const start = at(a), sweep = (at(b) - start + 4 * Math.PI) % (2 * Math.PI), pieces = Math.max(1, Math.ceil(sweep / ARC_PIECES - 1e-6));
    return Array.from({ length: pieces }, (_, i) => { const angle = start + (sweep * (i + 1)) / pieces; return pt(cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)); });
}

/** The tray's wrap: the face, four walls, a strip over each wall's edge and a turn-in down its inside and over the floor; an ear at each end of the back and front walls. */
function trayWrap({ L, W, H, board: t, lining, ear: E }: Sizes): BookSheet {
    const part: DesignPartKey = 'base';
    const [A, B, h, d] = [faceOf(L), faceOf(W), trayWall(H), Math.max(EAR_FOOT, t)];
    const { edge: e, step: s, radius: r, front: q, straight: a, nick: v } = lotionFlipTop36101108Reliefs(t);
    const tip = FLOOR_TIP, T = lining + tip, top = T + e, O = top + h;
    const [X, Y, width, height] = [O + A, O + B, 2 * O + A, 2 * O + B];
    const mx = (p: Pt) => pt(width - p.x, p.y), my = (p: Pt) => pt(p.x, height - p.y);
    // One corner of the sheet, from the left turn-in's free edge round to the back one's.
    const quarter: Step[] = [
        pt(0, O + s + r + tip), pt(tip, O + s + r), pt(T, O + s + r), arcTo(T + r, O + s, r, 1),
        pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O), pt(O - EAR_GAP - d, O - d), pt(O - E, O - d), pt(O - E, top),
        pt(O - t, top - t), pt(O, top - v), pt(O, top - a), arcTo(O + q, T, q, 1), pt(O + r, tip), pt(O + r + tip, 0),
    ];
    // Pacdora's cut walks to the start of a turn-in's round square, and from its end straight to the tip.
    const upper = [...quarter, ...mirroredRun([...quarter.slice(0, -2), pt(O + r, T), ...quarter.slice(-2)], mx)];
    // It starts at the outer corner of the back left ear; its second half is the first turned about the middle.
    const outline = startingAt([...upper, ...upper.map((p): Step => ({ ...p, x: width - p.x, y: height - p.y }))], 8);
    // Where the front's round is the smaller one, the round at the back of the right turn-in and at the front of the left have its radius down the sheet.
    if (q < r - EPS) outline.forEach((p, i) => {
        if ('r' in p && [pt(width - T, O + s + r), pt(T, Y - s - r)].some(({ x, y }) => Math.hypot(p.x - x, p.y - y) < 1e-6)) outline[i] = { ...p, ry: q };
    });
    const both = (line: Seg, flip: (p: Pt) => Pt): Seg[] => [line, { a: flip(line.a), b: flip(line.b) }];
    const creases = [
        seg(O, O, X, O), seg(X, O, X, Y), seg(X, Y, O, Y), seg(O, Y, O, O), seg(O - EAR_GAP, Y, O, Y),
        ...[seg(O, O, O, top), seg(O, top, X, top), seg(X, top, X, O), seg(O + r, T, X - r, T), seg(O + r, tip, X - r, tip)].flatMap((line) => both(line, my)),
        ...[seg(top, O + s, top, Y - s), seg(T, O + s + r, T, Y - s - r), seg(tip, O + s + r, tip, Y - s - r)].flatMap((line) => both(line, mx)),
        ...[seg(O - E, top, O, top), seg(O, top - v, O, top)].flatMap((line) => both(line, mx).flatMap((half) => both(half, my))),
    ];
    const side = quarterRound(T, O + s, r);
    const back = quarterRound(T, O, q).map(({ x, y }) => pt(y, x));
    const inside = { side: 'inside' as const };
    const walls = [
        fold(part, 'base-back', 'Tray back', rect(O, top, A, h), pt(O, O), pt(X, O), 'base-bottom'),
        fold(part, 'base-lining-back', 'Tray turn-in back', [pt(O, top), ...back, pt(O + r, T), pt(O + r, tip), pt(X - r, tip), pt(X - r, T), ...[...back].reverse().map(mx), pt(X, top)], pt(O, top), pt(X, top), 'base-back', 180, inside),
        fold(part, 'base-tip-back', 'Tray turn-in tip back', [pt(O + r, tip), pt(O + r + tip, 0), pt(X - r - tip, 0), pt(X - r, tip)], pt(O + r, tip), pt(X - r, tip), 'base-lining-back', -90, inside),
        fold(part, 'base-left', 'Tray left', [pt(O, O), pt(O, Y), pt(O - EAR_GAP, Y), pt(O - EAR_GAP - s, Y - s), pt(top, Y - s), pt(top, O + s), pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O)], pt(O, O), pt(O, Y), 'base-bottom'),
        fold(part, 'base-lining-left', 'Tray turn-in left', [pt(top, O + s), pt(top, Y - s), ...side.map(my), pt(tip, Y - s - r), pt(tip, O + s + r), ...[...side].reverse()], pt(top, O + s), pt(top, Y - s), 'base-left', 180, inside),
        fold(part, 'base-tip-left', 'Tray turn-in tip left', [pt(tip, O + s + r), pt(tip, Y - s - r), pt(0, Y - s - r - tip), pt(0, O + s + r + tip)], pt(tip, O + s + r), pt(tip, Y - s - r), 'base-lining-left', -90, inside),
        fold(part, 'base-ear-back-left', 'Tray corner ear back left', [pt(O, O), pt(O, top), pt(O - E, top), pt(O - E, O - d), pt(O - EAR_GAP - d, O - d), pt(O - EAR_GAP, O)], pt(O, O), pt(O, top), 'base-back', 90, inside),
        fold(part, 'base-ear-back-left-tab', 'Tray corner ear back left rim', [pt(O - E, top), pt(O - t, top - t), pt(O, top - v), pt(O, top)], pt(O - E, top), pt(O, top), 'base-ear-back-left', 90, inside),
    ];
    const mirror = (panel: Panel, flip: (p: Pt) => Pt, was: string, to: string): Panel => ({
        ...panel, id: panel.id.replace(was, to), name: panel.name.replace(was, to), polygon: panel.polygon.map(flip).reverse(),
        parentId: panel.parentId?.replace(was, to), hinge: panel.hinge && hinge(flip(panel.hinge.a), flip(panel.hinge.b)),
    });
    const right = walls.filter(({ id }) => id.includes('left')).map((panel) => mirror(panel, mx, 'left', 'right'));
    const front = [...walls, ...right].filter(({ id }) => id.includes('back')).map((panel) => mirror(panel, my, 'back', 'front'));
    // The print edge leaves out the point at the start of the round square where that lies a tenth of a millimetre from the round,
    // but Pacdora keeps the right one at some sizes. This sum gives 27 of the 34 read; it is not Pacdora's reason, which is not known (see the document).
    const [far, near] = [round(X - q, 2), round(X - r, 2)];
    const kept = (p: Step): Step => (q < r - EPS && far - near > 0.1 && Math.hypot(p.x - (X - r), p.y - T) < 1e-6 ? { ...p, x: p.x - 1e-5 } : p);
    return {
        part, name: 'Outside - Wrapping paper of interior box', outlines: [outlinePath(outline)], slits: [], creases,
        bleed: [bleedOf(outline.flatMap((p, i) => ('ry' in p && p.ry ? ovalPoints(outline[i - 1], p, p.r, p.ry) : [kept(p)])))],
        panels: [panelOf(part, 'base-bottom', 'Tray bottom', rect(O, O, A, B)), ...walls, ...right, ...front],
    };
}

/**
 * The tray's wrap on a high box, cut in two: a belt round the front and the two sides, with an ear at each end for the
 * back, and a strip over the back wall. Every turn-in lines its wall to the floor.
 */
function tallTrayWrap({ L, W, H, board: t, lining, ear: E }: Sizes): BookSheet {
    const part: DesignPartKey = 'base';
    const { edge: e, nick: v } = lotionFlipTop36101108Reliefs(t);
    const [side, front, h, strip] = [W + BELT.side, L + BELT.front, H + BELT.wall, L - BELT.strip];
    const tip = FLOOR_TIP, D = Math.min(BELT.turnIn, L / 4, W / 4);
    // Down the belt: the linings, the strip over the boards' edge, the walls and the turn-ins under the floor.
    const Q = tip + lining, top = Q + e, foot = top + h, end = foot + D;
    const [O, X1, X2, X3, X4] = from(E, [side, front, side, E]);
    const half = Math.sqrt(t * t - (t - v) * (t - v)), slanted = E * SLANT, angle = Math.asin((t - v) / t);
    const pieces = (turn: number) => BEND_MORE + Math.ceil(turn / ARC_PIECES);
    /**
     * The round of radius t between two turn-ins about x, from its left end, or from its middle for one of the strip's two
     * halves: a nick past the line at y, on the side `s`. Pacdora draws it in four bends, as points for the bleed (`fine`).
     */
    const bends = (x: number, y: number, s: 1 | -1, side: 1 | -1): Pt[] => {
        const bend = (a: Pt, c: Pt, b: Pt, turn: number) => Array.from({ length: pieces(turn) }, (_, i) => { const k = (i + 1) / pieces(turn), j = 1 - k; return pt(j * j * a.x + 2 * j * k * c.x + k * k * b.x, j * j * a.y + 2 * j * k * c.y + k * k * b.y); });
        const [base, line, crest] = [pt(x + side * t, y + s * (v - t)), pt(x + side * half, y), pt(x, y + s * v)];
        return [base, ...bend(base, pt(base.x, base.y + s * t * Math.tan(angle / 2)), line, angle), ...bend(line, pt(x + side * t * Math.tan((Math.PI / 2 - angle) / 2), crest.y), crest, Math.PI / 2 - angle)];
    };
    const low = Q + v - t;
    /** The gap between two turn-ins, from its left side: Pacdora rounds that side's corner only in the first one. */
    const gap = (x: number, fine: boolean, rounded = false): Step[] => fine
        ? [pt(x - t, low), ...bends(x, Q, 1, -1).slice(rounded ? 1 : pieces(angle)), ...bends(x, Q, 1, 1).reverse().slice(1)]
        : [pt(x - t, low), rounded ? arcTo(x - half, Q, t, 0) : pt(x - half, Q), arcTo(x + t, low, t, 0)];
    const lined = (a: number, b: number): Step[] => [pt(a + t, tip), pt(a + t + tip, 0), pt(b - t - tip, 0), pt(b - t, tip)];
    const bend_ = Math.max(FOOT_ROUND, t / 4), f = bend_ * Math.SQRT1_2, dip = bend_ - f, R = D + f - dip;
    const belt = (fine: boolean): Step[] => [
        pt(0, top), pt(0, tip + e), pt(O - t, tip + e), ...gap(O, fine, true), ...lined(O, X1), ...gap(X1, fine), ...lined(X1, X2), ...gap(X2, fine), ...lined(X2, X3), ...gap(X3, fine),
        pt(X3 + t, tip + e), pt(X4, tip + e), pt(X4, foot - slanted), pt(X3, foot), arcTo(X3 - f, foot + dip, bend_, 0),
        pt(X3 - R, end), pt(X2 + R, end), pt(X2 + f, foot + dip), arcTo(X2 - f, foot + dip, bend_, 0),
        pt(X2 - R, end), pt(X1 + R, end), pt(X1 + f, foot + dip), arcTo(X1, foot, bend_, 0), arcTo(X1 - f, foot + dip, bend_, 0),
        pt(X1 - R, end), pt(O + D, end), pt(O, foot), pt(0, foot - slanted),
    ];
    const [b0, b1] = [X1 + BELT.inset, X1 + BELT.inset + strip];
    const [y0, y1, y2, y3] = from(end + BELT.apart, [D, h, e]);
    const last = y3 + Q;
    const back = (fine: boolean): Step[] => [
        pt(b0, y1), pt(b0 + D, y0), pt(b1 - D, y0), pt(b1, y1), ...(fine ? bends(b1, y3, -1, -1).reverse() : [pt(b1, y3 - v), arcTo(b1 - t, y3 - v + t, t, 0)]),
        pt(b1 - t, last - tip), pt(b1 - t - tip, last), pt(b0 + t + tip, last), pt(b0 + t, last - tip), ...(fine ? bends(b0, y3, -1, 1) : [pt(b0 + t, y3 - v + t), arcTo(b0, y3 - v, t, 0)]),
    ];
    const creases = [
        ...[[O, X1], [X1, X2], [X2, X3]].flatMap(([a, b]) => [seg(a, top, b, top), seg(a, foot, b, foot), seg(a + half, Q, b - half, Q), seg(a + t, tip, b - t, tip)]),
        ...[O, X1, X2, X3].map((x) => seg(x, top, x, foot)),
        seg(0, top, O, top), seg(0, Q, O - half, Q), seg(X3, top, X4, top), seg(X3 + half, Q, X4, Q),
        seg(b0, y1, b1, y1), seg(b0, y2, b1, y2), seg(b0 + half, y3, b1 - half, y3), seg(b0 + t, last - tip, b1 - t, last - tip),
    ];
    const inside = { side: 'inside' as const };
    const wall = (key: 'front' | 'left' | 'right', a: number, b: number): Panel[] => [
        key === 'front' ? panelOf(part, 'base-front', 'Tray front', rect(a, top, b - a, h))
            : fold(part, `base-${key}`, `Tray ${key}`, rect(a, top, b - a, h), pt(key === 'left' ? b : a, top), pt(key === 'left' ? b : a, foot), 'base-front'),
        fold(part, `base-rim-${key}`, `Tray edge ${key}`, rect(a, Q, b - a, e), pt(a, top), pt(b, top), `base-${key}`, 90, inside),
        fold(part, `base-turnin-${key}`, `Tray turn-in ${key}`, rect(a + t, tip, b - a - 2 * t, lining), pt(a + t, Q), pt(b - t, Q), `base-rim-${key}`, 90, inside),
        fold(part, `base-tip-${key}`, `Tray turn-in tip ${key}`, lined(a, b), pt(a + t, tip), pt(b - t, tip), `base-turnin-${key}`, -90, inside),
        fold(part, `base-turnin-foot-${key}`, `Tray foot ${key}`, [pt(a, foot), pt(b, foot), pt(b - D, end), pt(a + D, end)], pt(a, foot), pt(b, foot), `base-${key}`, 90, inside),
    ];
    const ear = (key: 'left' | 'right', x: number, out: number): Panel =>
        fold(part, `base-ear-${key}`, `Tray corner ear ${key}`, [pt(x, tip + e), pt(x, foot), pt(out, foot - slanted), pt(out, tip + e)], pt(x, top), pt(x, foot), `base-${key}`, 90, inside);
    return {
        part, name: 'Outside - Wrapping paper of interior box', creases, outlines: [outlinePath(belt(false)), outlinePath(back(false))],
        slits: [O, X1, X2, X3].map((x) => seg(x, top, x, Q + v)), bleed: [bleedOf(belt(true)), bleedOf(back(true))],
        panels: [
            ...wall('front', X1, X2), ...wall('left', O, X1), ...wall('right', X2, X3), ear('left', O, 0), ear('right', X3, X4),
            panelOf(part, 'back-strip', 'Tray back', rect(b0, y1, strip, h)),
            fold(part, 'back-strip-turnin-foot', 'Tray foot back', [pt(b0, y1), pt(b0 + D, y0), pt(b1 - D, y0), pt(b1, y1)], pt(b0, y1), pt(b1, y1), 'back-strip', 90, inside),
            fold(part, 'back-strip-rim', 'Tray edge back', rect(b0, y2, strip, e), pt(b0, y2), pt(b1, y2), 'back-strip', 90, inside),
            fold(part, 'back-strip-turnin', 'Tray turn-in back', rect(b0 + t, y3, strip - 2 * t, lining), pt(b0 + t, y3), pt(b1 - t, y3), 'back-strip-rim', 90, inside),
            fold(part, 'back-strip-tip', 'Tray turn-in tip back', [pt(b0 + t, last - tip), pt(b1 - t, last - tip), pt(b1 - t - tip, last), pt(b0 + t + tip, last)], pt(b0 + t, last - tip), pt(b1 - t, last - tip), 'back-strip-turnin', -90, inside),
        ],
    };
}

/** The paper on the tray's floor. */
function floorPaper({ L, W, board: t }: Sizes): BookSheet {
    const outline = rect(0, 0, L - LINER_SHORT - 2 * t, W - LINER_SHORT - 2 * t);
    return { part: 'liner', name: 'Inside - Wrapping paper of interior box', outlines: [polygonsToPath([outline])], slits: [], creases: [], bleed: [bleedOf(outline)], panels: [panelOf('liner', 'liner-base', 'Tray floor paper', outline, { side: 'inside' })] };
}

/** The cover's board: flap, top, spine and bottom, their folds nicked at both ends, and a mark over each magnet. */
function coverBoard({ H, board: t, cover, magnet, marks }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid-board';
    const { length: A, flap, top, spine, bottom } = cover;
    const ys = from(0, [flap, top, spine, bottom]), folds = [ys[1], ys[2], ys[3]];
    const nick = Math.min(2 * t, 4, H / 4);
    const mark = magnet - 1 - MAGNET.radius;
    return {
        part, name: 'Hard board paper of cover box', bleed: [], outlines: [polygonsToPath([rect(0, 0, A, ys[4])])],
        slits: [...folds.flatMap((y) => [seg(0, y, nick, y), seg(A - nick, y, A, y)]), ...marks.map((x) => seg(x, mark, x, mark + nick))],
        creases: folds.map((y) => seg(nick, y, A - nick, y)),
        panels: coverFaces(part, 'Cover board', 0, A, ys, []),
    };
}

/** The cover's wrap: its four faces and, on every side, a strip over the board's edge and a turn-in. */
function coverWrap({ H, cover, board: t }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid';
    const e = overEdge(t), w = cover.length + 2 * COVER_WRAP.over;
    /** Strip and turn-in together, at the sides and at the two ends. */
    const reach = Math.min(COVER_WRAP.reach + t, w / 2), ends = Math.min(reach, H + COVER_WRAP.low);
    const [C, E] = [reach - e, ends - e], slant = C * SLANT;
    const [x1, x2, x3, x4, x5] = from(C, [e, w, e, C]);
    const ys = from(ends, [cover.flap + COVER_WRAP.over, cover.top, cover.spine, cover.bottom + COVER_WRAP.over]);
    const [y0, y1, y2, y3, y4] = ys, out = y4 + ends;
    const outline: Pt[] = [
        pt(x2, E), pt(x2 + E, 0), pt(x3 - E, 0), pt(x3, E), pt(x4, y0), pt(x5, y0 + slant), pt(x5, y4 - slant), pt(x4, y4),
        pt(x3, y4 + e), pt(x3 - E, out), pt(x2 + E, out), pt(x2, y4 + e), pt(x1, y4), pt(0, y4 - slant), pt(0, y0 + slant), pt(x1, y0),
    ];
    const creases = [
        ...ys.map((y) => seg(x2, y, x3, y)), seg(x2, E, x3, E), seg(x2, y4 + e, x3, y4 + e),
        ...[x1, x2, x3, x4].flatMap((x) => [0, 1, 2, 3].map((i) => seg(x, ys[i], x, ys[i + 1]))),
        ...ys.flatMap((y) => [seg(x1, y, x2, y), seg(x3, y, x4, y)]),
        ...[y1, y2, y3].flatMap((y) => [seg(0, y, x1, y), seg(x4, y, x5, y)]),
    ];
    const inside = { side: 'inside' as const };
    const sides = (['flap', 'top', 'spine', 'bottom'] as const).flatMap((key, i) => {
        const [a, b] = [ys[i], ys[i + 1]];
        const [upper, lower] = [i === 0 ? slant : 0, i === 3 ? slant : 0];
        return [
            fold(part, `lid-turnin-${key}-left`, `Cover turn-in ${key} left`, [pt(x2, a), pt(x2, b), pt(x1, b), pt(0, b - lower), pt(0, a + upper), pt(x1, a)], pt(x2, a), pt(x2, b), `lid-${key}`, 180, inside),
            fold(part, `lid-turnin-${key}-right`, `Cover turn-in ${key} right`, [pt(x3, a), pt(x4, a), pt(x5, a + upper), pt(x5, b - lower), pt(x4, b), pt(x3, b)], pt(x3, a), pt(x3, b), `lid-${key}`, 180, inside),
        ];
    });
    return {
        part, name: 'Outside - Wrapping paper of cover box', creases, bleed: [bleedOf(outline)], outlines: [outlinePath(outline)],
        slits: [x2, x3].flatMap((x) => [seg(x, y0, x, E), seg(x, y4, x, y4 + e)]),
        panels: [
            ...coverFaces(part, 'Cover', x2, w, ys, []),
            ...sides,
            fold(part, 'lid-turnin-front', 'Cover turn-in front', [pt(x2, y0), ...outline.slice(0, 4), pt(x3, y0)], pt(x2, y0), pt(x3, y0), 'lid-flap', 180, inside),
            fold(part, 'lid-turnin-end', 'Cover turn-in back', [pt(x3, y4), ...outline.slice(8, 12), pt(x2, y4)], pt(x2, y4), pt(x3, y4), 'lid-bottom', 180, inside),
        ],
    };
}

/** The paper inside the cover: over the flap, the top and a little of the spine. */
function coverPaper({ cover, board: t }: Sizes): BookSheet {
    const part: DesignPartKey = 'lid-liner';
    const w = cover.length - PAPER_SHORT;
    const ys = from(0, [cover.flap - PAPER_START, cover.top, Math.min(PAPER_SPINE, cover.spine - t)]);
    const outline = rect(0, 0, w, ys[3]);
    return {
        part, name: 'Inside - Wrapping paper of cover box', slits: [], bleed: [bleedOf(outline)], outlines: [polygonsToPath([outline])],
        creases: [seg(0, ys[1], w, ys[1]), seg(0, ys[2], w, ys[2])],
        panels: [
            panelOf(part, 'lid-liner-top', 'Cover paper top', rect(0, ys[1], w, ys[2] - ys[1]), { side: 'inside' }),
            fold(part, 'lid-liner-flap', 'Cover paper front flap', rect(0, 0, w, ys[1]), pt(0, ys[1]), pt(w, ys[1]), 'lid-liner-top', 90, { side: 'inside' }),
            fold(part, 'lid-liner-spine', 'Cover paper spine', rect(0, ys[2], w, ys[3] - ys[2]), pt(0, ys[2]), pt(w, ys[2]), 'lid-liner-top', 90, { side: 'inside' }),
        ],
    };
}

export const LOTION_FLIP_TOP_36101108_PARTS = ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner'] as const;

/** The six pieces, in Pacdora's order, each from its own cut corner. */
export const lotionFlipTop36101108Sheets = (s: Sizes): BookSheet[] => [trayBoard(s), s.tall ? tallTrayWrap(s) : trayWrap(s), floorPaper(s), coverBoard(s), coverWrap(s), coverPaper(s)];

export function generateRigidLotionFlipTop36101108(params: BoxParams): DielineResult {
    const s = lotionFlipTop36101108Sizes(params);
    const { L, W, H, board: t, cover } = s;
    const sheets = lotionFlipTop36101108Sheets(s);
    const panels: Panel[] = [], labels: SheetLabel[] = [];
    let y = 0;
    // As on Pacdora's page: the tray and the cover, a row each.
    for (const row of [sheets.slice(0, 3), sheets.slice(3)]) {
        const grid = sheetGrid([row.map((sheet): [string, Panel[]] => [sheet.name, sheet.panels])]);
        const area = bounds(grid.panels.map((panel) => panel.polygon));
        panels.push(...place(grid.panels, area.minX, area.minY + y));
        labels.push(...grid.labels.map((label) => ({ ...label, y: label.y + y })));
        y += area.height + ROW_GAP;
    }
    const result = buildDielineResult(panels, {
        parts: [...LOTION_FLIP_TOP_36101108_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        sizes: lotionFlipTop36101108Info(L, W, H, t),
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
        ],
    };
}
