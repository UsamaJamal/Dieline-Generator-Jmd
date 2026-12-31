import type { Pt } from '@/types/design';
import { printEdge as printEdgeOf } from '../printEdge';
import { foldSlot, lidFit } from './flipTopFolioDrawing';

/**
 * The drawing of Pacdora 203010, "Custom dimensions cartons lock-end dieline": a base and the lid that goes over it, two
 * loose pieces 20 mm apart on one sheet.
 *
 *              [ear][ wall ][ear]                    [ inner  ]
 *   [inner][roll][ side ][ floor ][ side ][roll][inner]     [ roll   ]
 *              [ear][ wall ][ear]               [ear][ front  ][ear]
 *                                               [side][ panel ][side]
 *                                               [ear][ back   ][ear]
 *                                                    [ roll   ]
 *                                                    [ inner  ]
 *
 * The base's side walls roll over their ears and lock with tabs into slots at the floor's edge; the lid's two long walls
 * roll over theirs and end in a flap that lies under the panel. The base folds inside the lid.
 *
 * All sizes in mm, y down, the sheet's top left corner at (0, 0). See docs/pacdora-reverse-engineering/lock-end-203010.md.
 */

const EPS = 1e-9, DEG = Math.PI / 180;
const near = (v: number, step = 1) => Math.floor(v / step + .5 + EPS) * step;
const half = (v: number) => near(v, .5);

export const PIECE_GAP = 20;

/** What the board's thickness gives: the same steps as 156260 (flipTopFolioDrawing), read here from 0.8 to 10 mm. */
export type LockEndBoard = {
    t: number;
    /** No double creases: a board of 0.8 mm or less rolls over one crease, and its slots are cut on three sides. */
    thin: boolean;
    /** The board to the half millimetre: the step of a relief, and how far an ear's crease is off its neighbour's. */
    end: number;
    /** Between the two creases of a doubled wall; the slots are as wide. */
    roll: number;
    /** How far the locking tab goes past the wall. */
    tab: number;
    /** The board and a third. */
    fit: number;
    /** What an inner wall is narrower than its wall, on each side. */
    step: number;
    /** Between an ear's corner and the creases it stands beside, and the round there. */
    gap: number;
    relief: number;
    /** Lean of the tabs' ends; on thin board, where the slots' ends lean too, that of a tab 1 mm short of its slot. */
    slant: number;
    /** The lid's lying flap is narrower than the wall it hangs on by this much less than `step`. */
    flap: number;
    /** What the lid's panel is wider than the box by, less its two doubled creases. */
    room: number;
    bleedMm: number;
};

/** Below this height (29 read against 30, on 0.5 and 3 mm board) the doubled creases stand closer. */
const LOW = 30;
/**
 * Between them on such a low box: 5 mm at most, less half the board's room (custom board from 0.8 to 9 mm at 322 x 100 x 22).
 */
const lowRoll = (t: number, thin: boolean) => (thin ? half(2 * t) : Math.min(5, foldSlot(t, true)) - lidFit(t) / 2);

/**
 * `own`: a flute the box's step holds under its own thickness (BCB-flute at 10 mm) keeps that one for what an inner wall and
 * the lying flap are narrower by, and for the room it takes off the lid's width.
 */
export function lockEndBoard(t: number, bleedMm = 5, own = t, H = Infinity): LockEndBoard {
    const thin = t <= .8 + EPS, end = half(t), fit = lidFit(t), thick = t > 2 + EPS;
    const step = thick ? lidFit(own) / 2 : near(t, .1), gap = t <= .5 + EPS ? 2 : Math.max(3, thick ? Math.min(fit, 6) : 0);
    return {
        t, thin, end, roll: H < LOW - EPS ? lowRoll(t, thin) : foldSlot(t, !thin), tab: t > 1.5 + EPS ? 2 : 1.5, fit,
        step, gap, relief: Math.min(end, gap / 2),
        slant: near(t, .25) + (thin ? .5 : 0), // Up to 0.3 mm board the flap is as wide as the wall it hangs on (0.25, 0.27 and 0.3 read; 0.35 is not).
        flap: thick ? Math.floor(2 * own + EPS) / 2 : t <= .3 + EPS ? 0 : end + Math.floor(t + EPS) / 2,
        room: 4 * own + 2 * t - 2 * lidFit(own), bleedMm,
    };
}

export type LockEndRules = {
    /** Locking tabs on each side of the base, and how long a slot is. */
    slots: number;
    slotLength: number;
    /** The base's ears and the lid's, from their crease. */
    baseEar: number;
    lidEar: number;
    /** The lid's flap that lies under its panel. */
    lidFlap: number;
    /** From one slot's middle to the next. */
    pitch: number;
    /** How wide a locking tab is at its foot. */
    tabLength: number;
    slotR: number;
    /** An ear's side stands off its corner by `gapX`, its rounding ends `gapY` from it, with a round of `relief`. */
    gapX: number;
    gapY: number;
    relief: number;
    /** The slant at an ear's free corner. */
    earRelief: number;
    /** The base's inner wall with its tabs, and without them; what it and the lid's are narrower than their walls, each side. */
    inner: number;
    innerWall: number;
    step: number;
    lidHeight: number;
    pieceGap: number;
};

export function lockEndRules(L: number, W: number, H: number, board: LockEndBoard): LockEndRules {
    const { t, end, roll, tab, gap, relief, step } = board;
    const slots = W >= 350 - EPS ? 3 : W >= 120 - EPS ? 2 : 1, ends = 2 * H + t + roll - 1.5 * end;
    const slotLength = near(slots === 1 ? .4 * W : W / (2 * slots + 1));
    return {
        slots, slotLength, pitch: 2 * slotLength, tabLength: slotLength - 1, slotR: Math.max(0, Math.min(roll, slotLength)) / 2,
        gapX: gap, gapY: gap, relief, earRelief: t, inner: H + tab, innerWall: H - 1.5 * end, step, lidHeight: H + t, pieceGap: PIECE_GAP,
        // Down to the whole millimetre where the height sets it: 80 at 40.3 high (Inner 322 x 204 x 40 on 0.5 mm white), 60 at 30.4, 72 at 36.1, 66 at 33.4 and 76 at 38.35 (31 December 2026).
        baseEar: Math.min(near(.4 * W), Math.floor(2 * H + EPS)),
        // An ear ends a board and a half-millimetre step short of the sheet's edge.
        lidEar: Math.min(near(.4 * (L + 4 * t)), ends),
        // No more than half the inner wall it ends (9 on 9 mm board at 22 mm high).
        lidFlap: Math.min(20, Math.max(10, near((H + t - 1.5 * end) / 4)), near((H + t - 1.5 * end) / 2)),
    };
}

/** A straight cut, or an arc about `c` from one angle to another (degrees, y down, clockwise positive). */
export type Seg = { a: Pt; b: Pt; c?: Pt; r?: number; from?: number; to?: number };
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
        if (r > 1e-9) this.segs.push({ a, b, c, r, from, to });
        this.cur = b;
        return this;
    }
}

/** Points along a run, arcs within `sag` mm of their chords; the first point is included. */
export function sampled(segs: Seg[], sag = .0005): Pt[] {
    const out: Pt[] = segs.length ? [segs[0].a] : [];
    for (const s of segs) {
        if (s.c) {
            const n = Math.max(3, Math.ceil(Math.abs((s.to! - s.from!) * DEG) / Math.sqrt(8 * sag / s.r!)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.r!, s.from! + (s.to! - s.from!) * i / n));
        }
        out.push(s.b);
    }
    return out;
}

/** A quarter of a piece made whole: mirrored left to right about `cx`, then top to bottom about `cy`. */
const flipX = (segs: Seg[], cx: number): Seg[] => [...segs].reverse().map((s) => {
    const m = (p: Pt) => ({ x: 2 * cx - p.x, y: p.y });
    return { a: m(s.b), b: m(s.a), ...(s.c ? { c: m(s.c), r: s.r, from: 180 - s.to!, to: 180 - s.from! } : {}) };
});
const flipY = (segs: Seg[], cy: number): Seg[] => [...segs].reverse().map((s) => {
    const m = (p: Pt) => ({ x: p.x, y: 2 * cy - p.y });
    return { a: m(s.b), b: m(s.a), ...(s.c ? { c: m(s.c), r: s.r, from: -s.to!, to: -s.from! } : {}) };
});
const joined = (runs: Seg[][]): Seg[] => {
    const tr = new Trace(runs[0][0].a.x, runs[0][0].a.y);
    for (const run of runs) for (const s of run) {
        if (s.c) tr.arc(s.c.x, s.c.y, s.r!, s.from!, s.to!);
        else tr.to(s.a.x, s.a.y).to(s.b.x, s.b.y);
    }
    return tr.to(runs[0][0].a.x, runs[0][0].a.y).segs;
};
/** The upper left quarter's run (from its left middle to its top middle), as the whole outline. */
const whole = (quarter: Seg[], cx: number, cy: number) => {
    const top = [quarter, flipX(quarter, cx)];
    return joined([...top, flipY(top[1], cy), flipY(top[0], cy)]);
};

export type Score = [number, number, number, number];
export type LockEndPart = 'base' | 'lid';

export function lockEndDrawing(L: number, W: number, H: number, board: LockEndBoard, u: LockEndRules = lockEndRules(L, W, H, board)) {
    const { t, thin, end: e, roll: m, step: S0 } = board, { step: S, gapX: gx, gapY: gy, relief: r, earRelief: er } = u;
    /** Where the round by an ear ends: the straight run from its corner (`along` the crease, `off` it) touches it there. Degrees past square. */
    const touch = (along: number, off: number) => {
        const d = Math.hypot(along - r, off - r);
        return d < 1e-9 ? 0 : 180 - Math.atan2(off - r, along - r) / DEG - Math.acos(Math.min(1, r / d)) / DEG;
    };
    /* The base. */
    const shy = thin ? m : 0;
    const wall = u.inner, xR = wall - shy, xRoll = xR + m, xB = xRoll + H, xE = xB + e;
    const lidH = u.lidHeight, xInner = wall - u.innerWall;
    /* The lid. */
    const panel = W + board.room + 2 * m, across = L + 4 * t;
    // The lid is the taller piece until its height is set low: then its ears or the base are.
    const lidTop = lidH - 1.5 * e + m + lidH + panel / 2, cy = Math.max(lidTop, W / 2 + H, panel / 2 - e + u.lidEar), height = 2 * cy;
    const y0 = cy - lidTop, yR = y0 + lidH - 1.5 * e, yRoll = yR + m, yP = yRoll + lidH, yE = yP + e;
    const baseW = 2 * xB + L, bcx = baseW / 2;
    const x0 = 2 * (xB + shy) + L + u.pieceGap - shy, xP = x0 + lidH, lcx = xP + across / 2, width = 2 * lcx - x0;

    const yF = cy - W / 2, yT = yF - H;
    const first = yF + (W - (u.slots - 1) * u.pitch - u.slotLength) / 2;
    const slots = Array.from({ length: u.slots }, (_, i): [number, number] => [first + i * u.pitch, first + i * u.pitch + u.slotLength]);
    // Thin board: a tab's foot is as wide as its slot, and what the tab is shorter by leans its ends in and the slot's too
    // (SW1 39, 40 and 41 at SW 41, 66 at 68, 34 at 34 on 0.5 mm; 31 December 2026).
    const short = (u.slotLength - u.tabLength) / 2, root = thin ? 0 : short, slant = thin ? board.slant - .5 + short : board.slant;

    /** `square`: the print edge's own run, with a square step where the low box's doubled crease turns back on 9 mm board (roll -1; its green line at 322 x 100 x 22 and 26). */
    const baseQuarter = (square: boolean) => {
        const tr = new Trace(xInner, cy);
        // Up the edge from the middle: a tab across the middle starts at its tip.
        const mid = slots.find(([a, b]) => a < cy && b > cy);
        if (mid) {
            tr.to(0, cy).segs.splice(0);
            tr.to(0, mid[0] + root + slant).to(xInner, mid[0] + root);
        }
        for (const [a, b] of [...slots].reverse()) {
            if (b > cy) continue;
            tr.to(xInner, b - root).to(0, b - root - slant).to(0, a + root + slant).to(xInner, a + root);
        }
        tr.to(xInner, yF + S).to(xR, yF + S);
        if (square) tr.to(xRoll, yF + S);
        tr.to(xRoll, yF).arc(xE - r, yF - r, r, 90, -touch(gy, gx)).to(xE - gy, yF - gx).to(xE - u.baseEar, yF - gx).to(xE - u.baseEar, yT + er).to(xE - er, yT + er).to(xE, yT);
        return tr.to(bcx, yT).segs;
    };
    const lidQuarter = new Trace(x0, cy).to(x0, yE).to(x0 + er, yE - er).to(x0 + er, yE - u.lidEar).to(xP - gx, yE - u.lidEar).to(xP - gx, yE - gy)
        .arc(xP - r, yE - r, r, 90 + touch(gy, gx), 0).to(xP, yRoll).to(xP + S, yR).to(xP + S, y0 + u.lidFlap + e).to(xP + S0 - board.flap, y0 + u.lidFlap)
        .to(xP + S0 - board.flap, y0).to(lcx, y0).segs;
    const outline = { base: whole(baseQuarter(false), bcx, cy), lid: whole(lidQuarter, lcx, cy) };
    const basePrint = m < -EPS ? whole(baseQuarter(true), bcx, cy) : outline.base;

    /* The slots at the floor's edge, inside the wall's crease. */
    const sr = u.slotR;
    const slotCuts = slots.flatMap(([a, b]): Seg[][] => {
        const left = thin
            ? new Trace(xB, a).to(xB + m, a + slant).to(xB + m, b - slant).to(xB, b).segs
            : new Trace(xB, a + sr).arc(xB + sr, a + sr, sr, 180, 270).arc(xB + m - sr, a + sr, sr, 270, 360).arc(xB + m - sr, b - sr, sr, 0, 90).arc(xB + sr, b - sr, sr, 90, 180).to(xB, a + sr).segs;
        return [left, flipX(left, bcx)];
    });

    const mirrorX = ([a, b, c, d]: Score, cx: number): Score => [2 * cx - a, b, 2 * cx - c, d];
    const mirrorY = ([a, b, c, d]: Score): Score => [a, 2 * cy - b, c, 2 * cy - d];
    const sideScores: Score[] = [];
    let from = yF;
    const inset = thin ? 0 : sr;
    for (const [a, b] of slots) { sideScores.push([xB, from, xB, a + inset]); from = b - inset; }
    sideScores.push([xB, from, xB, yF + W]);
    const left: Score[] = [...(thin ? [] : [[xR, yF + S, xR, yF + W - S] as Score]), [xRoll, yF, xRoll, yF + W], ...sideScores];
    const ear: Score = [xE, yT, xE, yF - r], ears = [ear, mirrorX(ear, bcx)];
    const baseScores: Score[] = [
        ...left, ...left.map((s) => mirrorX(s, bcx)), ...ears, ...ears.map(mirrorY),
        [xE - r, yF, baseW - xE + r, yF], [xE - r, yF + W, baseW - xE + r, yF + W],
    ];
    const xQ = 2 * lcx - xP, lidEarScore: Score = [x0, yE, xP - r, yE], lidEars = [lidEarScore, mirrorX(lidEarScore, lcx)];
    const long: Score[] = [[xP, yP, xQ, yP], [xP, yRoll, xQ, yRoll], ...(thin ? [] : [[xP + S, yR, xQ - S, yR] as Score])];
    const lidScores: Score[] = [
        ...lidEars, ...lidEars.map(mirrorY), ...long, ...long.map(mirrorY),
        [xP, yE - r, xP, height - yE + r], [xQ, yE - r, xQ, height - yE + r],
    ];
    return {
        board, rules: u, width, height, outline, slotCuts,
        scores: { base: baseScores, lid: lidScores } as Record<LockEndPart, Score[]>,
        slots, root, slant, cx: { base: bcx, lid: lcx }, cy,
        x: { inner: xInner, roll: xR, side: xRoll, floor: xB, ear: xE, lid: x0, panel: xP },
        y: { top: yT, floor: yF, inner: yR, roll: yRoll, panel: yP, ear: yE, lid: y0 },
        baseWidth: baseW, baseHeight: W + 2 * H,
        printEdge: (b: number) => ({ base: printEdgeOf(basePrint, b), lid: printEdgeOf(outline.lid, b) }),
    };
}
export type LockEndDrawing = ReturnType<typeof lockEndDrawing>;

/** The pieces are for the fold and the safe line: their rounds need no more points than this (mm off the arc). */
const FACE_SAG = .02;

/** One closed polygon per piece of board between creases, and the crease each hangs on. */
export function lockEndFaces(d: LockEndDrawing) {
    const { board, rules: u, x, y, cy, root, slant } = d, { thin, end: e } = board, { step: S, gapX: gx, gapY: gy, relief: r, earRelief: er } = u;
    const faces: Record<string, Pt[]> = {}, hinges: Record<string, Score> = {};
    const P = (px: number, py: number): Pt => ({ x: px, y: py });
    const bx = (v: number) => 2 * d.cx.base - v, lx = (v: number) => 2 * d.cx.lid - v, down = (v: number) => 2 * cy - v;
    const put = (id: string, points: Pt[], hinge?: Score) => { faces[id] = points; if (hinge) hinges[id] = hinge; };
    const round = (x0: number, y0: number, from: number, to: number) => sampled(new Trace(x0 + r * Math.cos(from * DEG), y0 + r * Math.sin(from * DEG)).arc(x0, y0, r, from, to).segs, FACE_SAG);
    const both = (points: Pt[], hinge: Score, name: (side: 0 | 1) => string, flip: (v: number) => number, axis: 'x' | 'y') => {
        put(name(0), points, hinge);
        const m = (p: Pt) => (axis === 'x' ? P(flip(p.x), p.y) : P(p.x, flip(p.y)));
        const [a, b] = [m(P(hinge[0], hinge[1])), m(P(hinge[2], hinge[3]))];
        put(name(1), points.map(m), [a.x, a.y, b.x, b.y]);
    };

    /* The base. */
    const yF = y.floor, yG = down(yF), sr = u.slotR;
    const inside: Pt[] = [];
    for (const [a, b] of d.slots) {
        inside.push(...(thin ? [P(x.floor, a), P(x.floor + board.roll, a + slant), P(x.floor + board.roll, b - slant), P(x.floor, b)]
            : sampled(new Trace(x.floor, a + sr).arc(x.floor + sr, a + sr, sr, 180, 270).arc(x.floor + board.roll - sr, a + sr, sr, 270, 360)
                .arc(x.floor + board.roll - sr, b - sr, sr, 0, 90).arc(x.floor + sr, b - sr, sr, 90, 180).segs, FACE_SAG)));
    }
    put('base', [P(x.floor, yF), ...inside, P(x.floor, yG), P(bx(x.floor), yG), ...inside.map((p) => P(bx(p.x), p.y)).reverse(), P(bx(x.floor), yF)]);
    both([P(x.side, yF), P(x.floor, yF), P(x.floor, yG), P(x.side, yG)], [x.floor, yF, x.floor, yG], (i) => `base-${i ? 'right' : 'left'}`, bx, 'x');
    const tabs = d.slots.flatMap(([a, b]) => [P(x.inner, a + root), P(0, a + root + slant), P(0, b - root - slant), P(x.inner, b - root)]);
    if (thin) both([P(x.side, yF), P(x.roll, yF + S), P(x.inner, yF + S), ...tabs, P(x.inner, yG - S), P(x.roll, yG - S), P(x.side, yG)], [x.side, yF, x.side, yG], (i) => `base-inner-${i ? 'right' : 'left'}`, bx, 'x');
    else {
        both([P(x.side, yF), P(x.roll, yF + S), P(x.roll, yG - S), P(x.side, yG)], [x.side, yF, x.side, yG], (i) => `base-rim-${i ? 'right' : 'left'}`, bx, 'x');
        both([P(x.roll, yF + S), P(x.inner, yF + S), ...tabs, P(x.inner, yG - S), P(x.roll, yG - S)], [x.roll, yF + S, x.roll, yG - S], (i) => `base-inner-${i ? 'right' : 'left'}`, bx, 'x');
    }
    const wall = [P(x.ear, y.top), P(bx(x.ear), y.top), ...round(bx(x.ear) + r, yF - r, 180, 90), ...round(x.ear - r, yF - r, 90, 0)];
    // The wall stands on the crease between the two rounds.
    both(wall, [x.ear - r, yF, bx(x.ear) + r, yF], (i) => `base-${i ? 'front' : 'back'}`, down, 'y');
    const ear = [P(x.ear, y.top), P(x.ear - er, y.top + er), P(x.ear - u.baseEar, y.top + er), P(x.ear - u.baseEar, yF - gx), P(x.ear - gy, yF - gx), P(x.ear, yF - r)];
    for (const [i, X] of [(v: number) => v, bx].entries()) {
        both(ear.map((p) => P(X(p.x), p.y)), [X(x.ear), y.top, X(x.ear), yF - r], (j) => `base-ear-${j ? 'front' : 'back'}-${i ? 'right' : 'left'}`, down, 'y');
    }

    /* The lid. */
    put('lid', [P(x.panel, y.panel), P(lx(x.panel), y.panel), P(lx(x.panel), down(y.panel)), P(x.panel, down(y.panel))]);
    both([P(x.lid, y.ear), ...round(x.panel - r, y.ear - r, 90, 0), P(x.panel, down(y.ear) + r), ...round(x.panel - r, down(y.ear) + r, 0, -90), P(x.lid, down(y.ear))],
        [x.panel, y.ear - r, x.panel, down(y.ear) + r], (i) => `lid-${i ? 'right' : 'left'}`, lx, 'x');
    const lidEar = [P(x.lid, y.ear), P(x.lid + er, y.ear - er), P(x.lid + er, y.ear - u.lidEar), P(x.panel - gx, y.ear - u.lidEar), P(x.panel - gx, y.ear - gy), P(x.panel - r, y.ear)];
    for (const [i, X] of [(v: number) => v, lx].entries()) {
        both(lidEar.map((p) => P(X(p.x), p.y)), [X(x.lid), y.ear, X(x.panel - r), y.ear], (j) => `lid-ear-${i ? 'right' : 'left'}-${j ? 'front' : 'back'}`, down, 'y');
    }
    both([P(x.panel, y.roll), P(lx(x.panel), y.roll), P(lx(x.panel), y.panel), P(x.panel, y.panel)], [x.panel, y.panel, lx(x.panel), y.panel], (i) => `lid-${i ? 'front' : 'back'}`, down, 'y');
    const a = x.panel + S, f = x.panel + board.step - board.flap;
    const inner = [P(a, y.inner), P(a, y.lid + u.lidFlap + e), P(f, y.lid + u.lidFlap), P(f, y.lid), P(lx(f), y.lid), P(lx(f), y.lid + u.lidFlap), P(lx(a), y.lid + u.lidFlap + e), P(lx(a), y.inner)];
    const rolled: Score = [x.panel, y.roll, lx(x.panel), y.roll];
    if (thin) both([P(x.panel, y.roll), ...inner, P(lx(x.panel), y.roll)], rolled, (i) => `lid-inner-${i ? 'front' : 'back'}`, down, 'y');
    else {
        both([P(x.panel, y.roll), P(a, y.inner), P(lx(a), y.inner), P(lx(x.panel), y.roll)], rolled, (i) => `lid-rim-${i ? 'front' : 'back'}`, down, 'y');
        both(inner, [a, y.inner, lx(a), y.inner], (i) => `lid-inner-${i ? 'front' : 'back'}`, down, 'y');
    }
    return { faces, hinges };
}

/** How many locking tabs Pacdora takes at most on each side. */
const MOST_SLOTS = 5;

/** The least and the most Pacdora takes in its Details panel, read at 322 x 204 x 102 mm on 0.8, 1, 1.5, 2, 3 and (in part) 5 mm board, NX, NY and R on 1.2, 2.5, 2.9, 4, 5, 6.5 and 7 too, and at 400 x 360 x 90 and 250 x 150 x 120 on 3 mm. */
export type Range = readonly [number, number];
export function lockEndLimits(L: number, W: number, H: number, board: LockEndBoard) {
    const { t, end, roll, tab, step, fit, gap } = board;
    const reach = Math.round(.8 * W + EPS);
    return {
        slots: [1, MOST_SLOTS] as Range,
        baseEar: [Math.max(10, near(W / 15)), Math.min(Math.floor(W / 2 + EPS), 2 * H)] as Range,
        /** To 6 only where the board's own is over 3 mm: 3 on 2.5 and 2.9 mm board, 6 on 3, 4, 5, 6.5 and 7. */
        gapX: [t <= .5 + EPS ? 2 : 3, gap > 3 + EPS ? 6 : 3] as Range,
        /** NY from the board, to the half millimetre (0.5 to 7 mm read), to one and a half NX; R to half NX and no more than that board (31 December 2026). */
        gapY: (gapX: number): Range => [Math.min(end, near(1.5 * gapX)), near(1.5 * gapX)],
        relief: (gapX: number): Range => [0, Math.min(gapX / 2, end)],
        /** A single tab and more than two have one length of their own. */
        slotLength: (n: number): Range => {
            if (n === 2) return [near(W / 6), near(W / 3)];
            if (n === 1) return [near(.3 * W), near(.7 * W)];
            const own = near(W / (2 * n + 1));
            return [own, own];
        },
        pitch: (n: number, length: number): Range => (n === 1 ? [length, length] : [length, Math.max(length, (reach - length) / (n - 1))]),
        tabLength: (length: number): Range => [length - 2, length],
        slotR: [0, roll / 2] as Range,
        inner: [H + tab, H + tab + 1] as Range,
        innerWall: [H - 1.5 * end, H - end] as Range,
        step: [Math.min(step, Math.max(.5, fit / 2)), Math.max(step, t)] as Range,
        lidHeight: [Math.min(H + t, Math.max(20, near(H / 3))), H + t] as Range,
        lidFlap: (lidHeight: number): Range => [10, Math.max(10, near((lidHeight - 1.5 * end) / 2))],
        lidEar: (lidHeight: number): Range => [10, Math.max(10, Math.min(Math.floor((L + 4 * t) / 2 + EPS), lidHeight + roll + H - 1.5 * end))],
        earRelief: [0, t] as Range,
        pieceGap: [10, 40] as Range,
    };
}
