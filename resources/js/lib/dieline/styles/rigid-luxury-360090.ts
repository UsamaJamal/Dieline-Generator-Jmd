import type { BoxParams, ChipboardPiece, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, offset, pt, rect, round, signedArea, sizeToMm } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { lidBaseTrayBoard, mirrored } from './rigid-lid-base';
import { luxury360090Info } from './rigidLuxuryInfo';
import { place, sheetGrid } from './sheetGrid';

/**
 * Luxury rigid box, from Pacdora's 360090 (docs/pacdora-reverse-engineering/rigid-luxury-360090.md): two board trays
 * of the same size, one the bottom box and one the top box, joined along the back by a paper hinge, and an interior
 * frame standing in the bottom box that the top box shuts over. Eight loose pieces: each tray's board and its wrap,
 * the frame's board and its wrap (each in two halves), and the two papers of the hinge (inside and back).
 *
 * Inputs are Pacdora's manufacture size: a tray's floor board, L × W, and its walls' height H. Every piece is a
 * formula in L, W, H and the board's thickness t; nothing is kept per size or per thickness.
 */

/** A wrap's face is this much longer and wider than the tray's floor board, and its wall this much higher than the board's (mm). */
const FACE_OVER = 0.7;
const WALL_OVER = 0.3;
/** The strip of wrap over a board's edge is the board and this (mm), to the tenth below as Pacdora rounds: 1, 1.5, 2, 2.5, 3.5 and 4.5 at 0.5 to 4 mm board, 1, 1.1 and 1.2 at 0.58, 0.63 and 0.72 mm. */
const EDGE_OVER = 0.5;
const tenth = (mm: number) => Number(mm.toFixed(1));
/**
 * The wraps' wall, the digits after the tenth cut off: 86 at 85.72 high, 53.4 at 53.15 and 8.1 at 7.85. But 32.2 at exactly 32 high (100 x 100
 * in 2 mm), as on 361030 and 36201102 (31 December 2026).
 */
const wrapWall = (H: number) => (Math.abs(H - 32) < 1e-6 ? 32.2 : Number(/^\d+(\.\d)?/.exec(String(H + WALL_OVER))?.[0] ?? H + WALL_OVER));
// The tenth below is taken in floating point, and there Pacdora's sum falls a whole tenth short at six boards: 0.6, 1.4, 1.9, 2.4, 2.9
// and 3.4 mm (1.0 at 0.6, 1.8 at 1.4; but 1.2 at 0.7, 4.4 at 3.9). Every tenth from 0.5 to 5 mm was read here and every one to 2.9 and
// seven more to 4.9 on 360151, with some 50 boards between them (29 December 2026). This way of writing the sum falls short at the same six.
export const edgeStrip = (t: number) => Number((Math.floor((t + 1.7) * 100 / 10) / 10 - 1.7 + EDGE_OVER).toFixed(1));
/**
 * A tray's wrap turns this far in over the edge (mm), and never more than half the wall, to the whole millimetre below:
 * 20 at 42, 60, 80 and 100 high, 18 at 36, 15 at 30, 12 at 25 high. The length does not count (199 long at 42 high
 * reads 20, 120 long at 25 high reads 12). The frame wrap's ears, the trays' back ears (this and 10 mm) and the inside
 * paper's flaps (this less half a millimetre) follow it. Half of an odd height was read once (12.5, drawn 12): to the
 * whole millimetre below, or to the even one, is not verified.
 */
const TURN_MAX = 20;
export function luxury360090TurnIn(wall: number): number {
    return Math.min(TURN_MAX, Math.floor(wall / 2 + 1e-9));
}
/**
 * The box's own length and width cap the turn-ins too (range sweep, 24 December 2026, boards of 0.5, 1 and 2 mm):
 * - never more than half the width, to the whole millimetre below: 17 at 35 wide, 15 at 30, 20 from 40 up;
 * - on a box under 100 mm long the trays' wraps turn in 15 mm at most (15 at 60, 70, 83, 90, 95, 97, 99 and 99.5 long,
 *   20 at 100, 103, 105 and up). The frame wrap's ears and the trays' front corner ears do not follow this one:
 *   they stay 20 at 90, 97 and 99 long.
 * - from a height of 120 mm those ears are 30 mm long, not 20 (25 December 2026: 20 at 106 to 119.5 high, 30 at 120,
 *   121, 122, 150, 200, 300, 500, 800, 1200 and 2000; the step is on the height itself, the same in 0.5 and 2 mm
 *   board). Half the width still caps them (25 at 50 wide, 29 at 59, 30 at 61 and up). The trays' turn-ins do not
 *   follow: they stay 20, and 15 on a short box (60 and 99 long at 150 high).
 * `ear` is those ears, `tray` the trays' turn-ins, their back ears and the inside paper's flaps.
 */
const SHORT_BOX = { below: 100, turnMax: 15 };
const TALL_EAR = { from: 120, length: 30 };
export function luxury360090TurnIns(H: number, L: number, W: number): { ear: number; tray: number } {
    const across = Math.floor(W / 2 + 1e-9);
    const turn = Math.min(luxury360090TurnIn(H), across);
    const ear = H >= TALL_EAR.from - 1e-9 ? Math.min(TALL_EAR.length, across) : turn;
    return { ear, tray: L < SHORT_BOX.below - 1e-9 ? Math.min(turn, SHORT_BOX.turnMax) : turn };
}
/**
 * The frame's wrap turns in over the frame's top by its board's height: 20 mm under 80 mm high, 30 mm from 80 mm, and
 * never more than half the height, to the whole millimetre below. Read at fourteen heights from 33 to 108 mm in 2, 3
 * and 4 mm board: 16 at 33, 19 at 38, 20 from 44 to 79, 30 from 80 (the step is on the board's height H + 10 - t, not
 * on H: 72 high is 20 in 4 mm board and 30 in 2 mm).
 */
const FRAME_TURN = { low: 20, high: 30, from: 80 };
export function luxury360090FrameTurnIn(height: number): number {
    return Math.min(height >= FRAME_TURN.from - 1e-9 ? FRAME_TURN.high : FRAME_TURN.low, Math.floor(height / 2 + 1e-9));
}
/**
 * In a narrow box the frame's turn-in has only half the frame's inside width less a millimetre, to the whole millimetre
 * below: (W - 2 boards - 2) / 2. Read 17 at 40 wide in 2 mm board, 18 at 40 and 15 at 35 wide in 1 mm, 13 at 30 wide in
 * 0.5 mm; 20 at 44 and 45 wide in 1 mm and at 50 wide in 2 mm (range sweep, 24 December 2026).
 */
const FRAME_TURN_ROOM = 2;
export function luxury360090FrameTurnInAcross(height: number, W: number, board: number): number {
    return Math.max(0, Math.min(luxury360090FrameTurnIn(height), Math.floor((W - 2 * board - FRAME_TURN_ROOM) / 2 + 1e-9)));
}
/** At the back a tray's wrap has no wall: its face turns up the back wall by the turn-in, and the side walls go this much further round the corner (mm). */
const BACK_EAR_OVER = 10;
/** A front corner ear ends this far short of the face's corner, along the side wall's edge (mm). */
const EAR_GAP = 0.15;
/** A front corner ear's foot is this far above the face's corner, and at least the board (mm): 2.5 up to 2.5 mm board, 3, 3.5 and 4 at 3, 3.5 and 4 mm. */
const EAR_FOOT = 2.5;
/** A board's corner squares hang on two nicks, two boards from each wall's end and two boards long, 4 mm at most. */
const NICK_MAX = 4;
/** The interior frame's board, and its wrap's wall, are this much higher than a tray's wall less the board (mm): 50 at 42 high in 2 mm. */
const FRAME_BOARD_OVER = 10;
/** The frame's boards are this much shorter than the tray's floor, besides two boards (the first half) or three (the second) (mm). */
const FRAME_PLAY = 0.8;
/** The frame wrap's long wall is this much shorter than the floor, and its short wall this much, besides two boards (mm). */
const FRAME_WRAP_LONG = 0.5;
const FRAME_WRAP_SHORT = 1.3;
/** The two halves of the frame's board, and of its wrap, lie this far apart on their sheet (mm). */
const FRAME_APART = 20;
/** A frame wrap's ear slants in at this angle. */
const EAR_SLANT = Math.tan((10 * Math.PI) / 180);
/** Pacdora draws a crease this long at the top of the first half's far end, on the frame's board and on its wrap (mm). */
const STUB = 0.0001;
/** The hinge's papers are this much shorter than the tray is long; the inside one two boards more (mm). */
const HINGE_SHORT = 0.5;
/** The inside paper's middle strip, between its two flaps, is two boards and this (mm). */
const HINGE_MID = 1.5;
/** Print bleed round the papers (mm). */
const BLEED = 3;
/** A round is drawn as this many straight pieces. */
const ARC_STEPS = 32;
/**
 * Pacdora's bleed is not its cut outline moved out: it is that outline, from the point its path starts at, with every
 * round taken as straight pieces of 18° at most (15° on a round under 1 mm: only 0.5 mm was read, so where between 0.5
 * and 1 mm the step changes is not verified), then every point left out that lies within 0.1 mm of the line from the
 * last point kept to the next point (0.099 to 0.102 fit the readings), and what is left moved out 3 mm with sharp
 * corners. Read on the drawings at 0.5, 1, 1.5, 2, 3 and 4 mm and on the five DXF exports: see pacdoraBleed.
 */
const BLEED_ARC_STEP = Math.PI / 10;
const BLEED_SMALL_ARC_STEP = Math.PI / 12;
const BLEED_SMALL_ARC = 1;
const BLEED_SIMPLIFY = 0.1;
/** A point of a merged outline this near the line between its neighbours is on it (mm; the merge rounds to 0.001). */
const ON_LINE = 0.0015;

/** From one row of pieces to the next on the sheet: room for the names, as sheetGrid leaves (mm). */
const ROW_GAP = 60;

const EPS = 1e-9;

/**
 * A side wall's edge lies this far below the face's corner, from this board on (mm): read 0 at 0.5 and 0.7 mm; 0.5 at
 * 1, 1.5, 1.8, 2 and 2.5 mm; 1 at 3, 3.5 and 4 mm. Half the board to the half millimetre gives the same steps. Where
 * the steps lie between 0.7 and 1 mm, and between 2.5 and 3 mm, is not verified.
 */
const WALL_STEPS = [{ from: 1, step: 0.5 }, { from: 3, step: 1 }];
/**
 * The turn-ins' round corners are this share of the board, to the half millimetre, and never under ROUND_MIN: read
 * 0.5, 0.5, 1, 1, 1.5, 1.5, 2, 2.5, 3 and 3 at 0.5, 0.7, 1, 1.5, 1.8, 2, 2.5, 3, 3.5 and 4 mm. Those ten readings leave
 * 0.786 to 0.8125 for the share (three quarters would give 2.5 at 3.5 mm).
 */
const ROUND_SHARE = 0.8;
const ROUND_MIN = 0.5;
/**
 * The cut up the corner line from a front wall's top crease is half of the board and this, up to CORNER_CUT_MAX, and
 * never less than the side wall's step: read 0.3 at 0.5 mm, 0.4 at 0.7 mm, 0.5 from 1 to 2.5 mm, 1 from 3 to 4.9 mm,
 * 1.5 at 5 mm (where the side wall's step stays 1).
 */
const CORNER_CUT_OVER = 0.1;
const CORNER_CUT_MAX = 0.5;
const CORNER_CUT_THICK = { from: 5, cut: 1.5 };

/**
 * The wraps' small cuts, which follow the board's thickness. Read on Pacdora's drawing at 0.5, 0.7, 1, 1.5, 1.8, 2,
 * 2.5, 3, 3.5 and 4 mm; where a step lies between two of those readings is not verified.
 */
export function luxury360090Reliefs(t: number) {
    const edge = edgeStrip(t);
    const step = WALL_STEPS.reduce((found, { from, step }) => (t >= from - EPS ? step : found), 0);
    // Never more than the board itself: 0.95 and 0.98 at those boards, 1 at 1.02 mm (29 December 2026).
    const radius = Math.max(ROUND_MIN, Math.min(t, Math.round(2 * ROUND_SHARE * t + EPS) / 2));
    const nick = t >= CORNER_CUT_THICK.from - EPS ? CORNER_CUT_THICK.cut : Math.max(step, Math.min(CORNER_CUT_MAX, (t + CORNER_CUT_OVER) / 2));
    // The front turn-in's rounds start past the cut up the corner line, so they are the strip less that cut where that is
    // smaller: 0.9 at 0.95 and 0.98 mm, 2.9 at 3.45 mm (read off the drawing, 29 December 2026).
    const front = round(Math.min(radius, edge - nick), 3);
    return {
        edge,
        step,
        radius,
        front,
        /** The straight part of the edge strip beside a front round: the rest of the strip (0.5, 0.7, 0.5, 1, 0.8, 1, 1, 1, 1 and 1.5 at the first ten boards read). */
        straight: edge - front,
        nick,
        /** The round ends of the back slots and the rounds at the back corners: the board to the nearest 0.05 mm (0.9 at 0.92, 0.95 at 0.95, 1 at 0.98 and 1.02 mm). */
        slot: round(Math.round((t + EPS) / 0.05) * 0.05, 2),
        /** A front corner ear's foot above the face's corner. */
        foot: Math.max(EAR_FOOT, t),
    };
}

export type Luxury360090Sizes = {
    L: number;
    W: number;
    H: number;
    board: number;
    /** A tray's wrap: its face, its wall, its turn-in (also the corner ears' width and the back flap), the back ears. */
    wrap: { length: number; width: number; wall: number; turnIn: number; ear: number; backEar: number };
    /** The frame: its board's height and its two halves' walls; its wrap's wall, turn-in, ears and walls. */
    frame: { height: number; first: [number, number]; second: [number, number]; wall: number; turnIn: number; ear: number; long: number; short: number; crease: number };
    /** The hinge's papers: the inside one's width, flap and middle strip; the back one's width and half height. */
    inside: { width: number; flap: number; mid: number };
    back: { width: number; half: number };
    inner: { length: number; width: number; depth: number };
    /** The shut box outside, as Pacdora's Info gives it. */
    outer: { length: number; width: number; depth: number };
};

export function luxury360090Sizes(params: BoxParams): Luxury360090Sizes {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? sizeToMm(own, params) : t || 2;
    const { ear, tray: turnIn } = luxury360090TurnIns(H, L, W);
    const frameWall = H + FRAME_BOARD_OVER - board;
    const info = luxury360090Info(L, W, H, board);
    return {
        L, W, H, board,
        // The wraps' face to the tenth, by toFixed: 200.7 x 161 on 200.02 x 160.27, 188 x 141.9 on 187.35 x 141.25 (29 December 2026).
        wrap: { length: tenth(L + FACE_OVER), width: tenth(W + FACE_OVER), wall: wrapWall(H), turnIn, ear, backEar: turnIn + BACK_EAR_OVER },
        frame: {
            height: frameWall,
            first: [L - 2 * board - FRAME_PLAY, W - 2 * board - FRAME_PLAY],
            second: [L - 3 * board - FRAME_PLAY, W - 3 * board - FRAME_PLAY],
            wall: frameWall,
            turnIn: luxury360090FrameTurnInAcross(frameWall, W, board),
            ear,
            long: L - 2 * board - FRAME_WRAP_LONG,
            short: W - 2 * board - FRAME_WRAP_SHORT,
            crease: L - 2 * board - FRAME_PLAY,
        },
        inside: { width: L - HINGE_SHORT - 2 * board, flap: turnIn - HINGE_SHORT, mid: 2 * board + HINGE_MID },
        back: { width: L - HINGE_SHORT, half: H - HINGE_SHORT },
        inner: info.inner,
        outer: info.outer,
    };
}

type Seg = { a: Pt; b: Pt };
/** A round of an outline, from the point before it: about c, from angle a0 to a1 (radians; the sheet's y runs down). */
type Round = { c: Pt; r: number; a0: number; a1: number };
type Node = Pt | Round;
/** One piece, from its cut outline's top left corner. */
type Sheet = { part: DesignPartKey; name: string; panels: Panel[]; outlines: Node[][]; slits: Seg[]; creases: Seg[]; bleed: boolean };

const seg = (ax: number, ay: number, bx: number, by: number): Seg => ({ a: pt(ax, ay), b: pt(bx, by) });
const DEG = Math.PI / 180;
const round_ = (cx: number, cy: number, r: number, from: number, to: number): Round => ({ c: pt(cx, cy), r, a0: from * DEG, a1: to * DEG });
const isRound = (node: Node): node is Round => 'r' in node;
const onRound = ({ c, r }: Round, a: number) => pt(c.x + r * Math.cos(a), c.y + r * Math.sin(a));

/** An outline as points: each round as `pieces(round)` straight pieces. Points that fall on the one before are left out. */
function flatten(outline: Node[], pieces: (round: Round) => number): Pt[] {
    const out: Pt[] = [];
    const push = (p: Pt) => {
        const last = out[out.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 1e-7) out.push(p);
    };
    for (const node of outline) {
        if (!isRound(node)) push(node);
        else {
            const n = pieces(node);
            for (let k = 1; k <= n; k++) push(onRound(node, node.a0 + ((node.a1 - node.a0) * k) / n));
        }
    }
    while (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= 1e-7) out.pop();
    return out;
}

/**
 * A closed line of points made simpler, as Pacdora's bleed is: from the first point on, a point is left out when it
 * lies within `by` of the line from the last point kept to the point after it.
 */
function simpler(ring: Pt[], by: number): Pt[] {
    const off = (p: Pt, a: Pt, b: Pt) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const len = dx * dx + dy * dy;
        if (len < 1e-18) return Math.hypot(p.x - a.x, p.y - a.y);
        const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
    };
    const kept = [ring[0]];
    for (let i = 1; i < ring.length; i++) {
        if (off(ring[i], kept[kept.length - 1], ring[(i + 1) % ring.length]) > by) kept.push(ring[i]);
    }
    return kept;
}

/** A closed line without the points that lie on the line between their neighbours (the pieces of a merged outline leave them). */
function withoutPointsOnLines(ring: Pt[]): Pt[] {
    const out = [...ring];
    for (let i = 0; i < out.length && out.length > 3; ) {
        const [a, p, b] = [out[(i + out.length - 1) % out.length], out[i], out[(i + 1) % out.length]];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const away = len < 1e-9 ? 0 : Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
        const between = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) > 0 && (p.x - b.x) * (a.x - b.x) + (p.y - b.y) * (a.y - b.y) > 0;
        if (away < ON_LINE && between) {
            out.splice(i, 1);
            i = Math.max(0, i - 1);
        } else i++;
    }
    return out;
}

/** Pacdora's bleed round one cut outline (see BLEED_ARC_STEP). `startToo`: its first point is left out too where it is that near the line (361030's tray wrap, which starts in the middle of an edge). */
export function pacdoraBleed(outline: Node[], startToo = false): Pt[] {
    const ring = flatten(outline, ({ r, a0, a1 }) => Math.max(1, Math.ceil(Math.abs(a1 - a0) / (r < BLEED_SMALL_ARC - EPS ? BLEED_SMALL_ARC_STEP : BLEED_ARC_STEP) - 1e-6)));
    // Tidy: no corner piece on the side the outline turns to, where one next to a short edge would stick out as a spur.
    const tidy = simpler(startToo ? [...ring.slice(-2), ...ring.slice(0, -2)] : ring, BLEED_SIMPLIFY);
    const [start, a, b] = [tidy[0], tidy[tidy.length - 1], tidy[1]];
    const near = startToo && Math.abs((start.x - a.x) * (b.y - a.y) - (start.y - a.y) * (b.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y) <= BLEED_SIMPLIFY;
    const grown = offset([near ? tidy.slice(1) : tidy], BLEED, true);
    const whole = grown.reduce<Pt[]>((best, poly) => (Math.abs(signedArea(poly)) > Math.abs(signedArea(best)) ? poly : best), []);
    return withoutPointsOnLines(whole);
}

/**
 * A tray's board (Pacdora's "hard board paper"): the floor with a wall on each side, the corners cut off at half the
 * wall. Each corner square is cut from the two walls beside it, but for a nick near the board's edge.
 */
function trayBoard(part: 'base' | 'lid', name: string, { L, W, H, board: t }: Luxury360090Sizes): Sheet {
    const [x0, x1, y0, y1] = [H, H + L, H, H + W];
    const [width, height] = [L + 2 * H, W + 2 * H];
    const half = H / 2;
    const nick = Math.min(2 * t, NICK_MAX);
    const outline = [
        pt(half, 0), pt(width - half, 0), pt(width, half), pt(width, height - half),
        pt(width - half, height), pt(half, height), pt(0, height - half), pt(0, half),
    ];
    // From a corner of the floor out along the wall's end: cut to the nick, and again beyond it.
    const slits = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => {
        const [ex, ey] = [x === x0 ? 0 : width, y === y0 ? 0 : height];
        const [sx, sy] = [x === x0 ? 1 : -1, y === y0 ? 1 : -1];
        return [
            seg(x, y, x, ey + sy * 2 * nick), seg(x, ey + sy * nick, x, ey),
            seg(x, y, ex + sx * 2 * nick, y), seg(ex + sx * nick, y, ex, y),
        ];
    }));
    return {
        part: `${part}-board`,
        name,
        outlines: [outline],
        slits,
        creases: [seg(x0, y0, x0, y1), seg(x0, y0, x1, y0), seg(x1, y0, x1, y1), seg(x0, y1, x1, y1)],
        bleed: false,
        panels: place(lidBaseTrayBoard(part, L, W, H, t, true), 0, 0),
    };
}

/**
 * A tray's wrap: the face in the middle, the front wall above it with a corner ear at each end, the side walls left
 * and right; an edge strip and a turn-in beyond each wall. Below the face, at the back, there is no wall: the face
 * turns up by the turn-in between two mitres, and each side wall goes on round the corner as an ear.
 */
function trayWrap(part: 'base' | 'lid', name: string, { wrap, board: t }: Luxury360090Sizes): Sheet {
    // T: the turn-in beyond each wall; E: the front corner ears' length, which a short box does not shorten.
    const { length: A, width: B, wall: h, turnIn: T, ear: E, backEar } = wrap;
    const { edge: e, step: s, straight: a, radius: r, front: q, nick: v, slot: n, foot } = luxury360090Reliefs(t);
    // On a low tray the ear's foot is no more than half the turn-in: 3.5 at a turn-in of 7 in 4 mm, 2 at 4 in 0.5 mm (31 December 2026).
    const d = Math.min(foot, T / 2);
    // The face's corner, the same across and down: turn-in, edge strip, wall.
    const O = T + e + h;
    const [X1, Y1] = [O + A, O + B];
    const [width, height] = [2 * O + A, O + B + backEar];
    const top = T + e;
    // A side turn-in's top edge: below the face's corner by the wall's step and the round.
    const u = s + r;
    // The back flap's mitre: from where it touches the corner's round, at 45°, out to the flap's edge.
    const touch = n * Math.SQRT1_2;
    const mitre = T - n + n * Math.SQRT2;
    const mx = (x: number) => width - x;

    const outline: Node[] = [
        pt(T, O + u), round_(T + r, O + u, r, 180, 270),
        pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O), pt(O - EAR_GAP - d, O - d), pt(O - E, O - d), pt(O - E, top),
        pt(O - t, top - t), pt(O, top - v), pt(O, top - a), round_(O + q, top - a, q, 180, 270),
        ...(q < r - EPS ? [pt(O + r, T)] : []), pt(O + r, 0), pt(X1 - r, 0), pt(X1 - r, T), round_(X1 - q, top - a, q, 270, 360),
        pt(X1, top - v), pt(X1 + t, top - t), pt(X1 + E, top), pt(X1 + E, O - d), pt(X1 + EAR_GAP + d, O - d), pt(X1 + EAR_GAP, O), pt(X1 + EAR_GAP + s, O + s),
        pt(mx(T + r), O + s), round_(mx(T + r), O + u, r, 270, 360),
        pt(width, O + u), pt(width, Y1 - n), pt(mx(T - n), Y1 - n), round_(mx(T - n), Y1, n, 270, 180), round_(mx(T - n), Y1, n, 180, 90),
        pt(mx(e), Y1 + n), pt(mx(e), height), pt(X1 + mitre, height), pt(X1 + mitre, Y1 + T), pt(X1 + touch, Y1 + n - touch),
        round_(X1, Y1 + n, n, 315, 270), round_(X1, Y1 + n, n, 270, 225),
        pt(X1 - mitre, Y1 + T), pt(O + mitre, Y1 + T), pt(O + touch, Y1 + n - touch),
        round_(O, Y1 + n, n, 315, 270), round_(O, Y1 + n, n, 270, 225),
        pt(O - mitre, Y1 + T), pt(O - mitre, height), pt(e, height), pt(e, Y1 + n), pt(T - n, Y1 + n),
        round_(T - n, Y1, n, 90, 0), round_(T - n, Y1, n, 0, -90),
        pt(0, Y1 - n), pt(0, O + u),
    ];
    const creases: Seg[] = [
        seg(O + r, T, X1 - r, T),
        seg(O - E, top, O, top), seg(O, top, O, O), seg(O, top, X1, top), seg(X1, O, X1, top), seg(X1, top, X1 + E, top),
        seg(T, O + u, T, Y1), seg(top, O + s, top, Y1), seg(O, O, O, Y1), seg(O, O, X1, O), seg(X1, Y1, X1, O),
        seg(mx(top), Y1, mx(top), O + s), seg(mx(T), Y1, mx(T), O + u),
        seg(T, Y1, T, height), seg(top, Y1, top, height), seg(top, Y1, O, Y1), seg(O, Y1, X1, Y1), seg(X1, Y1, mx(top), Y1),
        seg(mx(top), height, mx(top), Y1), seg(mx(T), height, mx(T), Y1),
    ];

    const id = (key: string) => `${part}-${key}`;
    const label = (text: string) => `${part === 'lid' ? 'Top box' : 'Bottom box'} ${text}`;
    const face = id(part === 'lid' ? 'top' : 'bottom');
    const fold = (key: string, text: string, polygon: Pt[], a: Pt, b: Pt, parentId: string, more: Partial<Panel> = {}): Panel => ({
        ...{ id: id(key), name: label(text), polygon, hinge: hinge(a, b), parentId, foldAngle: 90, side: 'outside', part },
        ...more,
    });
    const paper = { foldAngle: 180, side: 'inside' } as const;
    const front = fold('front', 'front', rect(O, top, A, h), pt(O, O), pt(X1, O), face);
    const frontTurnIn = fold('turnin-front', 'turn-in front', [
        pt(O, top), pt(X1, top), pt(X1, top - a), pt(X1 - r, T), pt(X1 - r, 0), pt(O + r, 0), pt(O + r, T), pt(O, top - a),
    ], pt(O, top), pt(X1, top), front.id, { ...paper, creases: [seg(O + r, T, X1 - r, T)] });
    const left = fold('left', 'left', [
        pt(O, O), pt(O, Y1), pt(top, Y1), pt(top, O + s), ...(s > 0 ? [pt(O - EAR_GAP - s, O + s), pt(O - EAR_GAP, O)] : [pt(O - EAR_GAP, O)]),
    ], pt(O, O), pt(O, Y1), face);
    const leftTurnIn = fold('turnin-left', 'turn-in left', [
        pt(top, O + s), pt(top, Y1), pt(T, Y1), pt(T - n, Y1 - n), pt(0, Y1 - n), pt(0, O + u), pt(T, O + u), pt(T + r, O + s),
    ], pt(top, O + s), pt(top, Y1), left.id, { ...paper, creases: [seg(T, O + u, T, Y1)] });
    const ear = fold('ear-front-left', 'corner ear front left', [
        pt(O, O), pt(O, top), pt(O - E, top), pt(O - E, O - d), pt(O - EAR_GAP - d, O - d), pt(O - EAR_GAP, O),
    ], pt(O, O), pt(O, top), front.id, { side: 'inside' });
    const earTab = fold('ear-front-left-turnin', 'corner ear front left turn-in', [
        pt(O - E, top), pt(O - t, top - t), pt(O, top - v), pt(O, top),
    ], pt(O - E, top), pt(O, top), ear.id, paper);
    const backFlap = fold('turnin-back', 'turn-in back', [
        pt(O, Y1), pt(X1, Y1), pt(X1 - mitre, Y1 + T), pt(O + mitre, Y1 + T),
    ], pt(O, Y1), pt(X1, Y1), face, { side: 'inside' });
    const backEar_ = fold('ear-back-left', 'corner ear back left', [
        pt(top, Y1), pt(O, Y1), pt(O - mitre, Y1 + T), pt(O - mitre, height), pt(top, height),
    ], pt(top, Y1), pt(O, Y1), left.id, { side: 'inside' });
    const backEarTab = fold('ear-back-left-turnin', 'corner ear back left turn-in', [
        pt(top, Y1), pt(top, height), pt(e, height), pt(e, Y1 + n), pt(T - n, Y1 + n), pt(T, Y1),
    ], pt(top, Y1), pt(top, height), backEar_.id, { ...paper, creases: [seg(T, Y1, T, height)] });

    const midX = width / 2;
    const right = (panel: Panel, key: string, text: string, parentId: string) => mirrored(panel, id(key), label(text), parentId, midX, null);
    const panels: Panel[] = [
        { id: face, name: label(part === 'lid' ? 'top' : 'bottom'), polygon: rect(O, O, A, B), foldAngle: 0, side: 'outside', part },
        front, frontTurnIn, left, leftTurnIn, ear, earTab, backFlap, backEar_, backEarTab,
        right(left, 'right', 'right', face),
        right(leftTurnIn, 'turnin-right', 'turn-in right', id('right')),
        right(ear, 'ear-front-right', 'corner ear front right', front.id),
        right(earTab, 'ear-front-right-turnin', 'corner ear front right turn-in', id('ear-front-right')),
        right(backEar_, 'ear-back-right', 'corner ear back right', id('right')),
        right(backEarTab, 'ear-back-right-turnin', 'corner ear back right turn-in', id('ear-back-right')),
    ];
    return { part, name, outlines: [outline], slits: [seg(O, top, O, top - v), seg(X1, top, X1, top - v)], creases, bleed: true, panels };
}

/**
 * The interior frame's board, in two halves: each a long wall and a short one with a crease between. The first
 * half's ends are notched a board deep over the middle half of its height; the second's ends carry the tongues that
 * fill them, and its walls are a board shorter.
 */
function frameBoard(name: string, { frame, board: t }: Luxury360090Sizes): Sheet {
    const part = 'sleeve-board';
    const { height: h, first: [a, b], second: [a2, b2] } = frame;
    const [q1, q3] = [h / 4, (3 * h) / 4];
    const x0 = a + b + FRAME_APART + t;
    const end = x0 + a2 + b2;
    const first = [
        pt(0, 0), pt(a, 0), pt(a + b, 0), pt(a + b, q1), pt(a + b - t, q1), pt(a + b - t, q3), pt(a + b, q3), pt(a + b, h),
        pt(0, h), pt(0, q3), pt(t, q3), pt(t, q1), pt(0, q1),
    ];
    const second = [
        pt(x0, 0), pt(x0 + a2, 0), pt(end, 0), pt(end, q1), pt(end + t, q1), pt(end + t, q3), pt(end, q3), pt(end, h),
        pt(x0, h), pt(x0, q3), pt(x0 - t, q3), pt(x0 - t, q1), pt(x0, q1),
    ];
    const wall = (key: string, text: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
        ...{ id: `${part}-${key}`, name: `Interior frame board ${text}`, polygon, foldAngle: 0, side: 'outside', part },
        ...more,
    });
    const split = (outline: Pt[], x: number, long: boolean) => {
        // The outline's points on one side of the crease at x, and the crease's two ends.
        const side = outline.filter((q) => (long ? q.x <= x + EPS : q.x >= x - EPS));
        return long ? [...side.slice(0, 2), pt(x, h), ...side.slice(2)] : [side[0], ...side.slice(1), pt(x, h)];
    };
    return {
        part,
        name,
        outlines: [first, second],
        slits: [],
        creases: [seg(a, 0, a, h), seg(x0 + a2, 0, x0 + a2, h), seg(a + b, 0, a + b, STUB)],
        bleed: false,
        panels: [
            wall('a-long', 'first long wall', split(first, a, true)),
            wall('a-short', 'first short wall', split(first, a, false), { hinge: hinge(pt(a, 0), pt(a, h)), parentId: `${part}-a-long`, foldAngle: 90 }),
            wall('b-long', 'second long wall', split(second, x0 + a2, true)),
            wall('b-short', 'second short wall', split(second, x0 + a2, false), { hinge: hinge(pt(x0 + a2, 0), pt(x0 + a2, h)), parentId: `${part}-b-long`, foldAngle: 90 }),
        ],
    };
}

/** The centre of the round of radius r from `from` to `to`, the short way, turning to the left on the sheet. */
function roundBetween(from: Pt, to: Pt, r: number): Round {
    const [mx, my] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const chord = Math.hypot(dx, dy);
    const out = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4));
    const c = pt(mx + (out * dy) / chord, my - (out * dx) / chord);
    const a0 = Math.atan2(from.y - c.y, from.x - c.x);
    let a1 = Math.atan2(to.y - c.y, to.x - c.x);
    while (a1 > a0) a1 -= 2 * Math.PI;
    return { c, r, a0, a1 };
}

/**
 * The interior frame's wrap, in two halves: a long wall and a short one, a turn-in above each beyond an edge strip
 * with a round slot between the two. The first half has an ear at each end, slanting in at 10°; the second has none.
 * The walls' foot is cut straight: no paper turns under the frame.
 */
function frameWrap(name: string, { frame, board: t }: Luxury360090Sizes): Sheet {
    const part = 'sleeve';
    const { wall: h, turnIn: F, ear: T, long: P1, short: P2, crease: P1b } = frame;
    const e = edgeStrip(t);
    const top = F + e;
    const height = top + h;
    const slant = T * EAR_SLANT;
    const [xa, xb] = [T + P1, T + P1 + P2];
    const first: Node[] = [
        pt(T, top), pt(T, F), round_(T, F - t, t, 90, 0),
        pt(T + t, 0), pt(xa - t, 0), pt(xa - t, F - t), round_(xa, F - t, t, 180, 90), round_(xa, F - t, t, 90, 0),
        pt(xa + t, 0), pt(xb - t, 0), pt(xb - t, F - t), round_(xb, F - t, t, 180, 90),
        pt(xb, top), pt(xb + T, top + slant), pt(xb + T, height - slant), pt(xb, height), pt(T, height), pt(0, height - slant), pt(0, top + slant),
    ];
    // The second half: its slot's left side is where the first half's is (the long wall of the first half), its crease
    // and its slot's right side where the frame's board has its own (0.3 mm nearer): Pacdora draws it so.
    const x0 = xb + T + FRAME_APART;
    const [xs, xc] = [x0 + P1, x0 + P1b];
    const xe = xc + P2;
    const second: Node[] = [
        pt(x0, top), pt(x0, F), round_(x0, F - t, t, 90, 0),
        pt(x0 + t, 0), pt(xs - t, 0), pt(xs - t, F - t), round_(xs, F - t, t, 180, 90), roundBetween(pt(xs, F), pt(xc + t, F - t), t),
        pt(xc + t, 0), pt(xe - t, 0), pt(xe - t, F - t), round_(xe, F - t, t, 180, 90),
        pt(xe, height), pt(x0, height),
    ];
    const creases: Seg[] = [
        seg(T, top, T, height), seg(T, F, xa, F), seg(T, top, xa, top), seg(xa, top, xa, height),
        seg(xa, F, xb, F), seg(xa, top, xb, top), seg(xb, top, xb, height),
        seg(x0, F, xc, F), seg(x0, top, xc, top), seg(xc, top, xc, height), seg(xc, F, xe, F), seg(xc, top, xe, top),
        seg(xb, 0, xb, STUB),
    ];
    const panel = (key: string, text: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
        ...{ id: `${part}-${key}`, name: `Interior frame ${text}`, polygon, foldAngle: 0, side: 'outside', part },
        ...more,
    });
    const turnIn = (key: string, text: string, from: number, to: number, slotAt: number, parentId: string): Panel => panel(`turnin-${key}`, `turn-in ${text}`, [
        pt(from, top), pt(to, top), pt(to, F), pt(Math.min(to, slotAt) - t, F - t), pt(Math.min(to, slotAt) - t, 0), pt(from + t, 0), pt(from + t, F - t), pt(from, F),
    ], { hinge: hinge(pt(from, top), pt(to, top)), parentId, foldAngle: 180, side: 'inside', creases: [seg(from, F, to, F)] });
    const earOf = (key: string, text: string, x: number, out: 1 | -1, parentId: string): Panel => panel(`ear-${key}`, `ear ${text}`, [
        pt(x, top), pt(x + out * T, top + slant), pt(x + out * T, height - slant), pt(x, height),
    ], { hinge: hinge(pt(x, top), pt(x, height)), parentId, foldAngle: 90, side: 'inside' });
    return {
        part,
        name,
        outlines: [first, second],
        slits: [],
        creases,
        bleed: true,
        panels: [
            panel('a-long', 'first long wall', rect(T, top, P1, h)),
            panel('a-short', 'first short wall', rect(xa, top, P2, h), { hinge: hinge(pt(xa, top), pt(xa, height)), parentId: `${part}-a-long`, foldAngle: 90 }),
            turnIn('a-long', 'first long wall', T, xa, xa, `${part}-a-long`),
            turnIn('a-short', 'first short wall', xa, xb, xb, `${part}-a-short`),
            earOf('a-long', 'first long wall', T, -1, `${part}-a-long`),
            earOf('a-short', 'first short wall', xb, 1, `${part}-a-short`),
            panel('b-long', 'second long wall', rect(x0, top, P1b, h)),
            panel('b-short', 'second short wall', rect(xc, top, P2, h), { hinge: hinge(pt(xc, top), pt(xc, height)), parentId: `${part}-b-long`, foldAngle: 90 }),
            turnIn('b-long', 'second long wall', x0, xc, xs, `${part}-b-long`),
            turnIn('b-short', 'second short wall', xc, xe, xe, `${part}-b-short`),
        ],
    };
}

/** A strip of paper cut straight: bands one under the other, a crease between each two. */
function strip(part: DesignPartKey, name: string, width: number, bands: [key: string, text: string, height: number][]): Sheet {
    let y = 0;
    const panels: Panel[] = [];
    const creases: Seg[] = [];
    bands.forEach(([key, text, height], i) => {
        if (i) creases.push(seg(0, y, width, y));
        panels.push({
            id: `${part}-${key}`, name: text, polygon: rect(0, y, width, height), foldAngle: 0, side: 'outside', part,
            ...(i ? { hinge: hinge(pt(0, y), pt(width, y)), parentId: panels[i - 1].id } : {}),
        });
        y += height;
    });
    return { part, name, outlines: [rect(0, 0, width, y)], slits: [], creases, bleed: true, panels };
}

/** The eight pieces, in Pacdora's order, each from its own cut corner. */
export function luxury360090Sheets(s: Luxury360090Sizes): Sheet[] {
    const { inside, back } = s;
    return [
        trayBoard('base', 'Hard board paper of bottom box', s),
        trayWrap('base', 'Wrapping paper of bottom box', s),
        trayBoard('lid', 'Hard board paper of top box', s),
        trayWrap('lid', 'Wrapping paper of top box', s),
        frameBoard('Hard board paper of interior frame', s),
        frameWrap('wrapping paper of interior frame', s),
        // Inside the hinge: a flap on each tray's back wall, and between them a strip over the two walls' rims.
        strip('lid-liner', 'Inside - Connection paper', inside.width, [
            ['top', 'Inside connection paper, top box', inside.flap], ['top-rim', 'Inside connection paper, top box rim', inside.mid / 2],
            ['bottom-rim', 'Inside connection paper, bottom box rim', inside.mid / 2], ['bottom', 'Inside connection paper, bottom box', inside.flap],
        ]),
        // Outside the hinge: the back wall of the top box, and under the crease the back wall of the bottom box.
        strip('back-strip', 'Back - Connection paper', back.width, [
            ['top', 'Back connection paper, top box', back.half], ['bottom', 'Back connection paper, bottom box', back.half],
        ]),
    ];
}

export const LUXURY_360090_PARTS = ['base-board', 'base', 'lid-board', 'lid', 'sleeve-board', 'sleeve', 'lid-liner', 'back-strip'] as const;

const n4 = (v: number) => String(round(v, 4));
const closedPath = (outline: Pt[], dx: number, dy: number) => outline.map((q, i) => `${i ? 'L' : 'M'}${n4(q.x + dx)} ${n4(q.y + dy)}`).join(' ') + ' Z';
const linePath = ({ a, b }: Seg, dx: number, dy: number) => `M${n4(a.x + dx)} ${n4(a.y + dy)} L${n4(b.x + dx)} ${n4(b.y + dy)}`;
type Drawn = { cut: Pt[][]; slits: Seg[]; creases: Seg[]; bleed: Pt[][] };
/** A piece's lines: its outlines with each round as straight pieces, and Pacdora's bleed round each. */
const drawn = (sheet: Sheet): Drawn => ({
    cut: sheet.outlines.map((outline) => flatten(outline, () => ARC_STEPS)),
    slits: sheet.slits,
    creases: sheet.creases,
    bleed: sheet.bleed ? sheet.outlines.map((outline) => pacdoraBleed(outline)) : [],
});
/** A piece's lines as paths, moved by (dx, dy). */
const paths = (lines: Drawn, dx = 0, dy = 0) => ({
    cutPath: [...lines.cut.map((outline) => closedPath(outline, dx, dy)), ...lines.slits.map((line) => linePath(line, dx, dy))].join(' '),
    creasePaths: lines.creases.map((line) => linePath(line, dx, dy)),
    bleedPath: lines.bleed.map((outline) => closedPath(outline, dx, dy)).join(' '),
});

export function generateRigidLuxury360090(params: BoxParams): DielineResult {
    const s = luxury360090Sizes(params);
    const { L, W, H, frame, inner, outer } = s;
    const sheets = luxury360090Sheets(s);
    // Each board beside the paper that wraps it, the frame's two long pieces under them, the hinge's papers last.
    const rows = [[0, 1], [2, 3], [4], [5], [6, 7]];
    const panels: Panel[] = [];
    const labels: SheetLabel[] = [];
    let y = 0;
    for (const row of rows) {
        const grid = sheetGrid([row.map((i): [string, Panel[]] => [sheets[i].name, sheets[i].panels])]);
        const box = bounds(grid.panels.map((panel) => panel.polygon));
        panels.push(...place(grid.panels, box.minX, box.minY + y));
        labels.push(...grid.labels.map((label) => ({ ...label, y: label.y + y })));
        y += box.height + ROW_GAP;
    }
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const result = buildDielineResult(panels, {
        parts: [...LUXURY_360090_PARTS],
        combinedSheet: true,
        sheetLabels: labels,
        bleed: BLEED,
        // Pacdora's Info: the inside is the frame's; the manufacture size is a tray's board.
        sizes: { inner: size(inner.length, inner.width, inner.depth), knife: size(L, W, H), outer: size(outer.length, outer.width, outer.depth), foldOffset: 0 },
    });
    // Every piece's own lines, as Pacdora draws them, set where the piece lies on the sheet. The two wraps are the same.
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const lines = new Map<string, Drawn>();
    const placed = sheets.map((sheet) => {
        const same = sheet.part === 'lid' ? lines.get('base') : undefined;
        const own = same ?? drawn(sheet);
        lines.set(sheet.part, own);
        const at = bounds(result.panels.filter((panel) => panel.part === sheet.part).map((panel) => panel.polygon));
        partPaths[sheet.part] = paths(own);
        return paths(own, at.minX, at.minY);
    });
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number, quantity = 1): ChipboardPiece => ({ part, name, width: round(width, 2), height: round(height, 2), quantity });
    return {
        ...result,
        partPaths,
        dxfBleed: true,
        cutPath: placed.map((p) => p.cutPath).join(' '),
        creasePaths: placed.flatMap((p) => p.creasePaths),
        bleedPath: placed.map((p) => p.bleedPath).filter(Boolean).join(' '),
        chipboard: [
            piece('base-board', 'Bottom box board (one piece)', L + 2 * H, W + 2 * H),
            piece('lid-board', 'Top box board (one piece)', L + 2 * H, W + 2 * H),
            piece('sleeve-board', 'Interior frame board, notched half', frame.first[0] + frame.first[1], frame.height),
            piece('sleeve-board', 'Interior frame board, tongued half', frame.second[0] + frame.second[1] + 2 * s.board, frame.height),
        ],
    };
}
