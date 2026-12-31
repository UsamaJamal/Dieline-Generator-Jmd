import type { Pt } from '@/types/design';
import { printEdge as printEdgeOf } from '../printEdge';

/**
 * The drawing of Pacdora 184130, "Rotating magnetic gift box dieline": the outer box and the tray that stands on its middle
 * wall, two loose pieces 10 mm apart on one sheet.
 *
 *         [f1]      [f3]            [f3]      [f1]                  [ tip  ]
 *             [f2]      [f2]    [f2]      [f2]                [lk][e][ end ][e][lk]
 *   [glue][ 1 ][ 2 ][ 3 ][ 4 ][ 5 ][ 6 ][ 7 ][ 8 ][glue]   [tab][in][rim][side][ floor ][side][rim][in][tab]
 *             [f2]      [f2]    [f2]      [f2]                [lk][e][ end ][e][lk]
 *         [f1]      [f3]            [f3]      [f1]                  [ tip  ]
 *
 * The outer box's eight panels fold to two square cells side by side, 4 and 5 back to back between them; 1 and 8 lie on top,
 * each with a window that opens down along the middle wall. The typed size is the tray's. A cell is as deep as the tray's
 * half diagonal and 15 mm more, so that the tray can turn over in the opening.
 *
 * All sizes in mm, y down, the sheet's top left corner at (0, 0). See docs/pacdora-reverse-engineering/rotating-gift-184130.md.
 */

const EPS = 1e-9, DEG = Math.PI / 180;
const near = (v: number, step = 1) => Math.floor(v / step + .5 + EPS) * step;
const half = (v: number) => near(v, .5);

export const PIECE_GAP = 10;
/** Between a cell's panel and the half diagonal the tray turns with. */
const TURN_ROOM = 15;
/** What the outer box is longer than the tray, from one end flap's crease to the other. */
const LENGTH_ROOM = 36;
const GLUE_SLOPE = Math.tan(15 * DEG), LEAN = 5 * DEG, TIP_SLOPE = Math.tan(35 * DEG);
/** The tabs' depth; how far the outer box's dust flaps stand off their neighbours. */
const TIP = 12, GAP = 3;

export type RotatingGiftBoard = {
    t: number;
    /** How far a flap's crease lies off its neighbour's: the board, from over 1.5 mm half of it to the half millimetre. */
    step: number;
    /** The tray's strip over its doubled walls: two boards, 8 mm at least. */
    rim: number;
    /** What its corner flaps leave free beside the end walls: a board, 3 mm at least. */
    gap: number;
    /** The round beside the tray's end walls. */
    relief: number;
    /** The locking flaps' slots. */
    slot: number;
    bleedMm: number;
};

export function rotatingGiftBoard(t: number, bleedMm = 3): RotatingGiftBoard {
    const gap = Math.max(3, t);
    return {
        rim: Math.max(8, 2 * t), gap,
        t, step: t <= 1.5 + EPS ? t : half(t / 2),
        relief: Math.min(gap / 2, near((t <= .5 + EPS ? 1.3 : 1.2) * t, .05)),
        slot: Math.max(2, t), bleedMm,
    };
}

export type RotatingGiftRules = {
    /** A cell's panel, and the glue flaps at the strip's two ends. */
    panel: number;
    glue: number;
    /** The end flaps from their creases: panels 1 and 8, the leaning ones on 3 and 6, the dust flaps on 2, 4, 5 and 7. */
    plain: number;
    leaning: number;
    dust: number;
    /** The end flaps' corners. */
    round: number;
    window: { width: number; length: number; radius: number };
    /** The tray's locking flap from the inner wall's end crease, and its slot from the flap's top. */
    lock: number;
    lockTop: number;
    /** The tray's corner flaps. */
    corner: number;
    /** The tabs at the ends of the tray's inner walls. */
    tip: number;
};

export function rotatingGiftRules(L: number, W: number, H: number, board: RotatingGiftBoard): RotatingGiftRules {
    const { t, rim } = board, reach = Math.hypot(W / 2, H), panel = reach + TURN_ROOM;
    const plain = Math.min(panel - t, half(panel - Math.min(t, 1))), lockTop = Math.min(15, W / 4 - 4);
    return {
        panel, plain, leaning: panel - 1.5 * t, dust: Math.floor(panel / 2 + EPS),
        // The steps of 204030's glue flap: by the panels together.
        glue: panel >= 125 - EPS ? 19 : panel >= 62.5 - EPS ? 16 : 13,
        round: Math.min(8, near(panel / 12)),
        window: { width: panel - TURN_ROOM + t, length: L + 6, radius: Math.min(6, (reach - W / 2 + t) / 2) },
        lockTop, lock: lockTop + W / 2 - rim, corner: Math.min(W / 2 - t, 2 * H + rim),
        tip: Math.min(TIP, (W - 2 * (rim + t)) / 2 / TIP_SLOPE),
    };
}

/** A straight cut, an arc about `c` from one angle to another (degrees, y down, clockwise positive), or a quadratic curve bent to `q`. */
export type Seg = { a: Pt; b: Pt; c?: Pt; r?: number; from?: number; to?: number; q?: Pt };
const at = (c: Pt, r: number, deg: number): Pt => ({ x: c.x + r * Math.cos(deg * DEG), y: c.y + r * Math.sin(deg * DEG) });

/** A run of cuts, each starting where the last ended. */
class Trace {
    readonly segs: Seg[] = [];
    cur: Pt;
    constructor(x: number, y: number) { this.cur = { x, y }; }
    to(x: number, y: number) {
        const b = { x, y };
        if (Math.hypot(x - this.cur.x, y - this.cur.y) > 1e-9) this.segs.push({ a: this.cur, b });
        this.cur = b;
        return this;
    }
    /** An arc about (cx, cy); a straight cut leads to its start when it is not there yet. */
    arc(cx: number, cy: number, r: number, from: number, to: number) {
        const c = { x: cx, y: cy }, a = at(c, r, from), b = at(c, r, to);
        this.to(a.x, a.y);
        if (r > 1e-9 && Math.abs(to - from) > 1e-9) this.segs.push({ a, b, c, r, from, to });
        this.cur = b;
        return this;
    }
    /** The part of a circle that the page draws as one quadratic curve between its two tangents. */
    bent(cx: number, cy: number, r: number, from: number, to: number) {
        const c = { x: cx, y: cy }, a = at(c, r, from), b = at(c, r, to);
        this.to(a.x, a.y);
        if (r > 1e-9 && Math.abs(to - from) > 1e-6) this.segs.push({ a, b, q: at(c, r / Math.cos((to - from) / 2 * DEG), (from + to) / 2) });
        this.cur = b;
        return this;
    }
    add(s: Seg) {
        if (s.c) return this.arc(s.c.x, s.c.y, s.r!, s.from!, s.to!);
        this.to(s.a.x, s.a.y);
        if (!s.q) return this.to(s.b.x, s.b.y);
        this.segs.push(s);
        this.cur = s.b;
        return this;
    }
}

const CURVE_POINTS = 24;

/** Points along a run, arcs within `sag` mm of their chords; the first point is included. */
export function sampled(segs: Seg[], sag = .0005): Pt[] {
    const out: Pt[] = segs.length ? [segs[0].a] : [];
    for (const s of segs) {
        if (s.c) {
            const n = Math.max(3, Math.ceil(Math.abs((s.to! - s.from!) * DEG) / Math.sqrt(8 * sag / s.r!)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.r!, s.from! + (s.to! - s.from!) * i / n));
        }
        if (s.q) for (let i = 1, u = 1 / CURVE_POINTS; i < CURVE_POINTS; i++, u = i / CURVE_POINTS) {
            const [a, q, b] = [(1 - u) * (1 - u), 2 * u * (1 - u), u * u];
            out.push({ x: a * s.a.x + q * s.q.x + b * s.b.x, y: a * s.a.y + q * s.q.y + b * s.b.y });
        }
        out.push(s.b);
    }
    return out;
}

const flipX = (segs: Seg[], cx: number): Seg[] => [...segs].reverse().map((s) => {
    const m = (p: Pt) => ({ x: 2 * cx - p.x, y: p.y });
    return { a: m(s.b), b: m(s.a), ...(s.c ? { c: m(s.c), r: s.r, from: 180 - s.to!, to: 180 - s.from! } : {}), ...(s.q ? { q: m(s.q) } : {}) };
});
const flipY = (segs: Seg[], cy: number): Seg[] => [...segs].reverse().map((s) => {
    const m = (p: Pt) => ({ x: p.x, y: 2 * cy - p.y });
    return { a: m(s.b), b: m(s.a), ...(s.c ? { c: m(s.c), r: s.r, from: -s.to!, to: -s.from! } : {}), ...(s.q ? { q: m(s.q) } : {}) };
});
const joined = (runs: Seg[][]): Seg[] => {
    const tr = new Trace(runs[0][0].a.x, runs[0][0].a.y);
    for (const run of runs) for (const s of run) tr.add(s);
    return tr.to(runs[0][0].a.x, runs[0][0].a.y).segs;
};
/** The upper left quarter's run (from its left middle to its top middle), as the whole outline; `right` where the right half is cut otherwise, as seen from the left. */
const whole = (quarter: Seg[], cx: number, cy: number, right = quarter) => {
    const top = [quarter, flipX(right, cx)];
    return joined([...top, flipY(top[1], cy), flipY(top[0], cy)]);
};
/** Where the line from `p` touches the circle about `c`, as an angle in degrees: of its two touching points the one on the side `turn` (1 or -1). */
const touch = (p: Pt, c: Pt, r: number, turn: 1 | -1) => {
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    const deg = Math.atan2(p.y - c.y, p.x - c.x) / DEG + turn * Math.acos(Math.min(1, r / d)) / DEG;
    return deg < 0 ? deg + 360 : deg;
};

export type Score = [number, number, number, number];
export type RotatingGiftPart = 'case' | 'tray';

export function rotatingGiftDrawing(L: number, W: number, H: number, board: RotatingGiftBoard, u: RotatingGiftRules = rotatingGiftRules(L, W, H, board)) {
    const { t, step: o, relief: r, slot, rim: RIM } = board, { panel: p, glue, round: R } = u, h = t / 2;
    /* Heights: from the common middle up. */
    const boxHalf = (L + LENGTH_ROOM) / 2 + u.plain, trayHalf = L / 2 + H + RIM + H - t + u.tip;
    const cy = Math.max(boxHalf, trayHalf), height = 2 * cy;

    /* The outer box. */
    const y1 = cy - (L + LENGTH_ROOM) / 2, y3 = y1 + o, y2 = y1 + 2 * o;
    const x1 = glue, x2 = x1 + p, x3 = x2 + p, x4 = x3 + p, x5 = x4 + p + t;
    const boxQuarter = (() => {
        const tr = new Trace(0, cy).to(0, y1 + (glue + h) * GLUE_SLOPE).to(x1 + h, y1);
        const top = y1 - u.plain;
        tr.arc(x1 + h + R, top + R, R, 180, 270).arc(x2 - h - R, top + R, R, 270, 360);
        const dustTop = y2 - u.dust;
        const dust = (from: number, to: number) => tr.to(from, y2 - GAP).arc(from + R, dustTop + R, R, 180, 270).arc(to - R, dustTop + R, R, 270, 360).to(to, y2 - GAP);
        // The notch between the first two flaps: a round about the crease, half a board wide.
        const a = { x: x2, y: y2 - h }, da = x2 + GAP + h;
        // Where the line to the dust flap leaves this round the page has sine and cosine changed round: at 90 degrees less the angle at
        // which that line would touch it. Read point by point on 0.5, 3, 4 and 5 mm (31 December 2026); the other rounds end where the line touches.
        tr.arc(a.x, a.y, h, 180, 90).arc(a.x, a.y, h, 90, 90 - touch({ x: da, y: y2 - GAP }, a, h, 1));
        const db = x3 - GAP - t, b = { x: x3 - o, y: y2 - o };
        dust(da, db);
        tr.arc(b.x, b.y, o, touch({ x: db, y: y2 - GAP }, b, o, -1), 90).arc(b.x, b.y, o, 90, 0).to(x3, y3);
        // The leaning flap: 5 degrees in on both sides, its corners round.
        const topL = y3 - u.leaning, k = R * (1 - Math.sin(LEAN)) / Math.cos(LEAN), foot = u.leaning * Math.tan(LEAN);
        const lc = { x: x3 + foot + k, y: topL + R };
        tr.arc(lc.x, lc.y, R, 180 + 5, 270).arc(x3 + x4 - lc.x, lc.y, R, 270, 360 - 5).to(x4, y3);
        const c = { x: x4 + o, y: y2 - o }, dc = x4 + GAP + t;
        tr.arc(c.x, c.y, o, 180, 90).arc(c.x, c.y, o, 90, touch({ x: dc, y: y2 - GAP }, c, o, 1));
        dust(dc, x5 - GAP - t);
        return tr.to(x5 - o, y2).to(x5, y2).segs;
    })();
    const boxWidth = 2 * x5;

    /* A window in the first panel: three sides cut, the fourth folds on the glue flap's crease. */
    const wy = cy - u.window.length / 2, wr = Math.max(0, Math.min(u.window.radius, u.window.width, u.window.length / 2)), wx = x1 + u.window.width;
    const window = new Trace(x1, wy).arc(wx - wr, wy + wr, wr, 270, 360).arc(wx - wr, 2 * cy - wy - wr, wr, 0, 90).to(x1, 2 * cy - wy).segs;
    const windows = [window, flipX(window, x5)];

    /* The tray. */
    const X = boxWidth + PIECE_GAP, k1 = X + u.tip, k2 = k1 + H - 2 * t, k3 = k2 + RIM, k4 = k3 + H - t, cx = k4 + W / 2;
    const yM = cy - L / 2, yS = yM + o, yL = yM + RIM - h;
    const yW = yM - H, yR = yW - RIM, yT = yR - (H - t), rimX = k4 + RIM + t;
    /** The locking flaps' slots all open to the right: on the left half from the flap's inner side, on the right half from its outer one. */
    const trayRun = (slotOutside: boolean) => {
        const tr = new Trace(X, cy).to(X, yL + h + (t + u.tip) * TIP_SLOPE).to(k1 + t, yL + h);
        const top = yL - u.lock, left = k1 + t, right = k2 - h, deep = H / 2 - 2 * t, y0 = top + u.lockTop, s = slot / 2;
        if (slotOutside) tr.to(left, y0 + slot).arc(left + deep, y0 + s, s, 90, -90).to(left, y0);
        tr.to(left, top).to(right, top);
        if (!slotOutside) tr.to(right, y0).arc(right - deep, y0 + s, s, 270, 90).to(right, y0 + slot);
        tr.arc(k2, yL - h, h, 180, 90).arc(k2, yL - h, h, 90, 0).to(k2 + h + Math.max(0, 2 - t), yS);
        const e0 = k3 + h, e1 = k4 - board.gap, c = { x: k4 - r, y: yM };
        tr.to(e0, yS).to(e0, yS - u.corner).to(e1, yS - u.corner).to(e1, yS - board.gap);
        // The page draws the round's left half in curves that end where it crosses the flap's crease.
        const start = touch({ x: e1, y: yS - board.gap }, c, r, -1), crossing = 180 - Math.asin(Math.min(1, o / r)) / DEG;
        if (crossing < start - 1e-6) tr.bent(c.x, c.y, r, start, crossing).bent(c.x, c.y, r, crossing, 90);
        else tr.bent(c.x, c.y, r, start, 90);
        tr.arc(c.x, c.y, r, 90, 0);
        return tr.arc(k4 + RIM, yW, RIM, 180, 270).to(rimX, yR).to(rimX, yT).to(rimX + u.tip * TIP_SLOPE, yT - u.tip).to(cx, yT - u.tip).segs;
    };
    const trayQuarter = trayRun(false), trayRight = trayRun(true);
    const width = 2 * cx - X;
    const outline = { case: whole(boxQuarter, x5, cy), tray: whole(trayQuarter, cx, cy, trayRight) };

    const mirrorX = ([a, b, c, d]: Score, mid: number): Score => [2 * mid - a, b, 2 * mid - c, d];
    const mirrorY = ([a, b, c, d]: Score): Score => [a, 2 * cy - b, c, 2 * cy - d];
    const low = (y: number) => 2 * cy - y;
    const flaps: Score[] = [[x1 + h, y1, x2 - h, y1], [x2, y2, x3 - o, y2], [x3, y3, x4, y3], [x4 + o, y2, x5 - o, y2]];
    const y0 = y1 + h * GLUE_SLOPE;
    const uprights: Score[] = [[x1, y0, x1, wy], [x1, wy, x1, low(wy)], [x1, low(wy), x1, low(y0)], [x2, y2, x2, low(y2)], [x3, y3, x3, low(y3)], [x4, y3, x4, low(y3)]];
    const boxLeft = [...flaps, ...flaps.map(mirrorY), ...uprights];
    /** Where the round beside the end wall crosses the corner flap's crease. */
    const cross = k4 - r - Math.sqrt(Math.max(0, r * r - o * o));
    const inner: Score = [k1 + t, yL, k2, yL], ear: Score = [k3 + h, yS, cross, yS];
    const trayUp: Score[] = [[k1, yL + h + t * TIP_SLOPE, k1, low(yL + h + t * TIP_SLOPE)], [k2, yL, k2, low(yL)], [k3, yS, k3, low(yS)], [k4, yM, k4, low(yM)]];
    const trayLeft = [inner, ear, mirrorY(inner), mirrorY(ear), ...trayUp], xQ = 2 * cx - k4;
    const ends: Score[] = [[k4, yM, xQ, yM], [k4, yW, xQ, yW], [rimX, yR, 2 * cx - rimX, yR], [rimX, yT, 2 * cx - rimX, yT]];
    return {
        board, rules: u, width, height, outline, windows, quarter: { case: boxQuarter, tray: trayQuarter, trayRight },
        scores: {
            case: [...boxLeft, ...boxLeft.map((s) => mirrorX(s, x5)), [x5, y2, x5, low(y2)]],
            tray: [...trayLeft, ...trayLeft.map((s) => mirrorX(s, cx)), ...ends, ...ends.map(mirrorY)],
        } as Record<RotatingGiftPart, Score[]>,
        cx: { case: x5, tray: cx }, cy,
        x: { x1, x2, x3, x4, x5, k1, k2, k3, k4, rim: rimX, tray: X, window: wx, cross },
        y: { y0, y1, y2, y3, window: wy, main: yM, side: yS, lock: yL, wall: yW, rim: yR, end: yT },
        /** The tray's own height, for its size label. */
        trayHalf, boxHalf,
        printEdge: (b: number) => ({ case: printEdgeOf(outline.case, b, false, true), tray: printEdgeOf(outline.tray, b, false, true) }),
    };
}
export type RotatingGiftDrawing = ReturnType<typeof rotatingGiftDrawing>;

/** A face's rounds may stand this far off the drawn line: they only fold, the drawing has lines of its own. */
const FACE_SAG = .02;

/** Every panel's polygon and the crease it folds on. */
export function rotatingGiftFaces(d: RotatingGiftDrawing) {
    const { x, y, cy, cx, board: { t } } = d, h = t / 2;
    const faces: Record<string, Pt[]> = {}, hinges: Record<string, Score> = {};
    const P = (px: number, py: number): Pt => ({ x: px, y: py });
    const low = (v: number) => 2 * cy - v;
    const runs = { case: sampled(d.quarter.case, FACE_SAG), tray: sampled(d.quarter.tray, FACE_SAG), trayRight: sampled(d.quarter.trayRight, FACE_SAG) };
    const place = (part: keyof typeof runs, p: Pt) => runs[part].reduce((best, q, i, all) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(all[best].x - p.x, all[best].y - p.y) ? i : best), 0);
    /** The outline's points from one point to another. */
    const along = (part: keyof typeof runs, a: Pt, b: Pt) => runs[part].slice(place(part, a), place(part, b) + 1);
    const put = (id: string, points: Pt[], hinge?: Score) => { faces[id] = points; if (hinge) hinges[id] = hinge; };
    const mirrored = (points: Pt[], hinge: Score | undefined, flip: (p: Pt) => Pt): [Pt[], Score | undefined] => {
        const m = hinge && [flip(P(hinge[0], hinge[1])), flip(P(hinge[2], hinge[3]))];
        return [points.map(flip), m && [m[0].x, m[0].y, m[1].x, m[1].y]];
    };
    const across = (part: RotatingGiftPart) => (p: Pt) => P(2 * cx[part] - p.x, p.y);
    const down = (p: Pt) => P(p.x, low(p.y));
    /** On the left and on the right. */
    const sides = (part: RotatingGiftPart, name: (side: string) => string, points: Pt[], hinge?: Score) => {
        put(name('left'), points, hinge);
        put(name('right'), ...mirrored(points, hinge, across(part)));
    };
    /** At the back and at the front, and so on both sides. */
    const corners = (part: RotatingGiftPart, name: (side: string, end: string) => string, points: Pt[], hinge: Score) => {
        sides(part, (side) => name(side, 'back'), points, hinge);
        sides(part, (side) => name(side, 'front'), ...(mirrored(points, hinge, down) as [Pt[], Score]));
    };
    /** A face that is the same above and below the middle, from its upper half. */
    const tall = (upper: Pt[]) => [...upper, ...upper.map(down).reverse()];

    /* The outer case: 1 top, 2 side, 3 floor, 4 middle wall. */
    const wall = (p: Pt, q: Pt): Score => [p.x, p.y, q.x, q.y];
    const crease = (px: number, py: number) => wall(P(px, py), P(px, low(py)));
    sides('case', (s) => `floor-${s}`, tall([P(x.x3, y.y3), P(x.x4, y.y3)]), crease(x.x4, y.y3));
    sides('case', (s) => `middle-${s}`, tall([P(x.x4, y.y3), P(x.x4 + d.board.step, y.y2), P(x.x5, y.y2)]), crease(x.x4, y.y3));
    // The right half hangs on the left one by the crease between the two middle walls.
    hinges['middle-right'] = crease(x.x5, y.y2);
    sides('case', (s) => `side-${s}`, tall([P(x.x2, y.y2), P(x.x3 - d.board.step, y.y2), P(x.x3, y.y3)]), crease(x.x3, y.y3));
    const opening = sampled(d.windows[0], FACE_SAG);
    sides('case', (s) => `top-${s}`, [...tall([P(x.x1, y.y0), P(x.x1 + h, y.y1), P(x.x2 - h, y.y1), P(x.x2, y.y2)]), ...[...opening].reverse()], crease(x.x2, y.y2));
    const glueTop = y.y1 + (x.x1 + h) * GLUE_SLOPE;
    sides('case', (s) => `glue-${s}`, tall([P(0, glueTop), P(x.x1, y.y0)]), crease(x.x1, y.y0));
    sides('case', (s) => `window-${s}`, opening, crease(x.x1, y.window));
    // Where a crease meets a flap's straight side the outline has no corner of its own.
    const flap = (name: string, a: Pt, b: Pt) => corners('case', (s, e) => `${name}-${s}-${e}`, [a, ...along('case', a, b).filter((p) => p.y < a.y - 1e-6), b], wall(a, b));
    flap('top', P(x.x1 + h, y.y1), P(x.x2 - h, y.y1));
    flap('side', P(x.x2, y.y2), P(x.x3 - d.board.step, y.y2));
    flap('floor', P(x.x3, y.y3), P(x.x4, y.y3));
    flap('middle', P(x.x4 + d.board.step, y.y2), P(x.x5 - d.board.step, y.y2));

    /* The tray. */
    const tabTop = y.lock + h + (t + d.rules.tip) * TIP_SLOPE, k1Top = y.lock + h + t * TIP_SLOPE;
    const root = P(x.k4, y.main), turn = P(x.cross, y.side), ear = P(x.k3 + h, y.side);
    put('tray', tall([root, across('tray')(root)]));
    sides('tray', (s) => `tray-side-${s}`, tall([P(x.k3, y.side), turn, ...along('tray', turn, root).slice(1)]), crease(x.k4, y.main));
    sides('tray', (s) => `tray-rim-${s}`, tall([...along('tray', P(x.k2, y.lock), ear).slice(0, -1), P(x.k3, y.side)]), crease(x.k3, y.side));
    sides('tray', (s) => `tray-inner-${s}`, tall([P(x.k1, k1Top), P(x.k1 + t, y.lock + h), P(x.k1 + t, y.lock), P(x.k2, y.lock)]), crease(x.k2, y.lock));
    // On the shortest trays the page's two slanted cuts cross: the tab is what lies this side of their crossing.
    const tip = tabTop > cy ? P(x.k1 - (cy - k1Top) / TIP_SLOPE, cy) : P(x.tray, tabTop);
    sides('tray', (s) => `tray-tab-${s}`, tall([tip, P(x.k1, k1Top)]), crease(x.k1, k1Top));
    corners('tray', (s, e) => `tray-ear-${s}-${e}`, [...along('tray', ear, turn).slice(0, -1), turn], wall(ear, turn));
    const lockA = P(x.k1 + t, y.lock), lockB = P(x.k2, y.lock);
    const lock = (run: 'tray' | 'trayRight') => [lockA, ...along(run, lockA, lockB).slice(1)];
    const locks = { left: [lock('tray'), wall(lockA, lockB)] as const, right: mirrored(lock('trayRight'), wall(lockA, lockB), across('tray')) };
    for (const [s, [points, hinge]] of Object.entries(locks)) {
        put(`tray-lock-${s}-back`, [...points], hinge);
        put(`tray-lock-${s}-front`, ...mirrored([...points], hinge, down));
    }
    /** An end wall's faces, from their left half. */
    const end = (name: string, left: Pt[], hingeY: number, hingeX: number) => {
        const points = [...left, ...left.map(across('tray')).reverse()], hinge = wall(P(hingeX, hingeY), across('tray')(P(hingeX, hingeY)));
        put(`${name}-back`, points, hinge);
        put(`${name}-front`, ...mirrored(points, hinge, down));
    };
    const corner = P(x.k4, y.wall), rim = P(x.rim, y.rim), inner = P(x.rim, y.end);
    end('tray-end', [root, corner], y.main, x.k4);
    end('tray-end-rim', along('tray', corner, rim), y.wall, x.k4);
    end('tray-end-inner', [rim, inner], y.rim, x.rim);
    end('tray-end-tab', [inner, P(x.rim + d.rules.tip * TIP_SLOPE, y.end - d.rules.tip)], y.end, x.rim);
    return { faces, hinges };
}
