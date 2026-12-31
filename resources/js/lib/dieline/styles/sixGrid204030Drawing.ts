import { lidFit } from './flipTopFolioDrawing';
import type { Pt } from '@/types/design';
import { printEdge as printEdgeOf } from '../printEdge';

/**
 * The drawing of Pacdora 204030, "Custom dimensions folding box 6 grid": one sheet, no glue but the side flap.
 *
 *            [handle 1]            [handle 3]
 *            [lid 1   ] [end top 2] [lid 3   ] [end top 4]
 *   [glue  ] [wall 1  ] [wall 2   ] [wall 3  ] [wall 4   ]
 *            [floor 1 ] [floor 2  ] [floor 3 ] [floor 4  ]
 *            [divider1] [divider 2] [divider3] [divider 4]
 *
 * All sizes in mm, y down, the sheet's top left corner at (0, 0). See docs/pacdora-reverse-engineering/six-grid-204030.md.
 */

/** What the board's thickness gives. */
export type SixGridBoard = {
    t: number;
    /** The floor's and the handle foot's room for the board. */
    room: number;
    /** Radius of the relief at the foot of each wall crease; the dividers are inset by it on both sides. */
    relief: number;
    /** The slot down the end dividers and the hooks. */
    slot: number;
    /** The step beside lids and handles, and the end tops' level under the lids' creases; an end wall is two of them lower than the box. */
    step: number;
    /** What the last wall is short of the width. */
    last: number;
    /** Width of the slots across the length dividers, and the round that lifts the handle off its foot. */
    cross: number;
    bleedMm: number;
};

/**
 * The board's measures, read at the default size on custom corrugated board at 31 thicknesses from 0.8 to 10 mm and on custom
 * white paperboard at every twentieth from 0.2 to 0.8, and on BCB- to AAA-flute (11 to 15 mm) at 1000 x 400 x 300, 30 December
 * 2026. Paper under 0.75 mm has no step at all. `lidFit` is the step rule of
 * 156260 and 112043. `own` is the thickness the flute has by itself: where the box allows less (F-flute 1 mm at 60 long,
 * AA 9 mm and BCB 10 mm), the page shows and cuts the allowed one but keeps the room of the flute's own.
 */
export function sixGridBoard(t: number, bleedMm = 5, own = t): SixGridBoard {
    return {
        t, room: own - lidFit(own) / 2, relief: Math.min(3, Math.max(half(t), Math.min(1.5, half(2 * t)))), slot: 1 + half(2 * t),
        step: near(t / 1.5), last: t < .6 - EPS ? .5 : t <= 4 + EPS ? 1 : t <= 8 + EPS ? 2 : 3, cross: Math.min(10, Math.max(2.5, t)), bleedMm,
    };
}

const LEAN = 10;

/** How far into the sheet a long floor's crease starts: on the relief's round `step` below its top, or straight under its side. */
const reliefChord = (q: number, step: number) => (step >= q ? q : Math.sqrt(q * q - (q - step) * (q - step)));

export type SixGridRules = {
    glue: number;
    /** Handle flap height, its corner, and the small corner of every flap. */
    handle: number;
    handleR: number;
    corner: number;
    notch: number;
    /** Hand hole. */
    gripW: number;
    gripH: number;
    gripR: number;
    /** Side of the hook: half its width, height of its head, the head's corner, its level over the crease and its tongue. */
    hookHalf: number;
    head: number;
    headR: number;
    headRise: number;
    hookSlotLength: number;
    tongue: number;
    windowAt: number;
    /** A third of the length: end top, end floor and where the dividers cross. */
    third: number;
    topR: number;
    /** Lean of the end tops' sides, degrees: 10, less where a narrow top would come to a point (304 x 60 and 304 x 51, 30 December 2026). */
    topLean: number;
    /** How deep the dividers are slotted, and their holes. */
    cross: number;
    holeW: number;
    holeH: number;
};

const EPS = 1e-9, DEG = Math.PI / 180;
const near = (v: number, step = 1) => Math.floor(v / step + .5 + EPS) * step;
const half = (v: number) => near(v, .5);

/** The glue flap steps with the four walls together, and is never wider than a quarter of the width. */
function glueWidth(L: number, W: number, step: number) {
    const walls = 2 * (L + W) - step;
    return Math.min(walls > 800 ? 45 : walls > 700 ? 35 : walls > 600 ? 25 : walls > 500 ? 19 : walls > 250 ? 16 : 13, W / 4);
}

/** The small measures follow the whole third of the length, not the length itself (152.4 mm long: windows at 31, not 30). */
export function sixGridRules(L: number, W: number, H: number, board: SixGridBoard): SixGridRules {
    const { t, step, last } = board;
    const handle = Math.min(H, L / 2, Math.max(50, near(H / 2)));
    const third = near(L / 3), head = near(third / 5), windowAt = near(third * .6), gripH = near(handle / 2);
    // A low divider is slotted half its own height: 9 mm deep at 20 high on E- and B-flute, 8 on C, 6 on AC (31 December 2026).
    const cross = Math.min(Math.max(10, near(H / 3)), near((H - t) / 2));
    return {
        glue: glueWidth(L, W, last),
        handle, handleR: near(handle / 3), corner: Math.min(3, near(third * .03, .05)), notch: half(third * .3),
        // Three fifths of what is left between the two hooks' heads.
        gripW: near((L - 2 * windowAt - 2 * head) * .6), gripH, gripR: near(gripH / 2),
        hookHalf: half(W / 6), head, headR: near(head / 4), headRise: windowAt + 2 * step, hookSlotLength: half(third * .3),
        tongue: near(Math.min(H, W) / 3) - 2 * step, windowAt,
        third, topR: Math.min(near(third / 5), W / 4), topLean: Math.min(LEAN, Math.atan2(W / 4, third) / DEG),
        cross, // Never narrower than the slot, nor lower than the board and its step (13 and 15 mm board at 1000 x 400 x 300), but always
        // half of what the slot leaves of a low divider: 4 mm on 3 and 4 mm board, 3 on 9 mm, at 20 high (31 December 2026).
        holeW: Math.max(board.slot, Math.min(25, third / 4)), holeH: Math.min(Math.max(t + step, Math.min(20, near(third / 5))), near((H - cross - t) / 2)),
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

export type Score = [number, number, number, number];

const TAN = Math.tan(LEAN * DEG), COS = Math.cos(LEAN * DEG);
const GLUE_TAN = Math.tan(15 * DEG);

export function sixGridDrawing(L: number, W: number, H: number, board: SixGridBoard, u: SixGridRules = sixGridRules(L, W, H, board)) {
    const { t, room, relief: q, slot, step: STEP, cross: CROSS } = board, END = 2 * STEP, FOOT = CROSS;
    const r = u.corner;
    const x1 = u.glue, x2 = x1 + L, x3 = x2 + W, x4 = x3 + L, x5 = x4 + W - board.last;
    // Levels, top to bottom: the handles' crease, the lids' crease and the end tops' crease; then the floors' and dividers'.
    const yE = Math.max(u.handle + W / 2 + STEP, u.third), yL = yE - STEP, yF = yL - W / 2;
    const yFL = yL + H, yFE = yE + H - END;
    const yDL = yFL + W / 2 - room, yBL = yDL + H - t, yDE = yFE + u.third, yBE = yDE + H - t;
    const yFoot = yF - room, yRise = yFoot - FOOT, yTop = yF - u.handle, yNeck = yFoot + u.hookHalf + STEP;

    /** A lid with its handle, from its left foot to its right one. */
    const lid = (tr: Trace, a: number, square: boolean) => {
        const foot = (x: number, s: 1 | -1) => {
            if (square) return s > 0 ? tr.to(x, yFoot).to(x, yRise) : tr.to(x, yRise).to(x, yFoot);
            // The round is the slit's own end, about a point inside the slit. Turned about the handle's corner it has the same ends and length.
            return s > 0 ? tr.arc(x - FOOT, yFoot, FOOT, 0, -90) : tr.arc(x + FOOT, yFoot, FOOT, 270, 180);
        };
        const b = a + L, l = a + STEP, k = b - STEP, R = u.handleR;
        const small = (yRise - (yRise - r)) * TAN + r / COS, big = (yRise - (yTop + R)) * TAN + R / COS;
        tr.to(a, yNeck).to(l, yNeck - STEP).arc(l + r, yFoot + r, r, 180, 270);
        foot(a + u.notch, 1).arc(l + small, yRise - r, r, 90, 180 + LEAN)
            .arc(l + big, yTop + R, R, 180 + LEAN, 270).arc(k - big, yTop + R, R, 270, 360 - LEAN)
            .arc(k - small, yRise - r, r, -LEAN, 90);
        return foot(b - u.notch, -1).arc(k - r, yFoot + r, r, 270, 360).to(k, yNeck - STEP).to(b, yNeck);
    };
    /** An end top from the lid on its left to the one on its right (or to the sheet's end). */
    const endTop = (tr: Trace, a: number, last: boolean) => {
        const lean = u.topLean, tan = Math.tan(lean * DEG), R = u.topR, cy = yE - u.third + R, from = at({ x: a + STEP, y: yL }, STEP, lean);
        const cx = from.x + (from.y - (cy - R * Math.sin(lean * DEG))) * tan + R * Math.cos(lean * DEG), m = 2 * a + W;
        return tr.arc(a + STEP, yL, STEP, 180, lean).arc(cx, cy, R, 180 + lean, 270)
            .arc(m - cx, cy, R, 270, 360 - lean).arc(a + W - STEP, yL, STEP, 180 - lean, last ? 90 : 0);
    };
    /** An end floor and divider, right to left; a length floor and divider with its two cross slots. */
    const endFloor = (tr: Trace, a: number, b: number) => tr.arc(b - q - r, yBE - r, r, 0, 90).arc(a + q + r, yBE - r, r, 90, 180).to(a + q, yFE + q);
    const slotR = CROSS / 2;
    const longFloor = (tr: Trace, a: number) => {
        const b = a + L;
        tr.arc(b - q - r, yBL - r, r, 0, 90);
        for (const c of [b - u.third, a + u.third]) {
            tr.arc(c + slotR + r, yBL - r, r, 90, 180).arc(c, yBL - u.cross + slotR, slotR, 0, -180).arc(c - slotR - r, yBL - r, r, 0, 90);
        }
        return tr.arc(a + q + r, yBL - r, r, 90, 180).to(a + q, yFE + q);
    };
    // On a low box the slanted ends of the glue flap meet in its middle.
    const rise = Math.min(u.glue * GLUE_TAN, (yFE - yE) / 2);
    /** The sheet's edge. The print edge grows from the same run with a square step where each relief and each handle's foot is
     *  (at the foot the readings do not tell the step from the round: 0.02 mm of length on 10 mm board and thicker). */
    const edge = (square: boolean) => {
        const relief = (tr: Trace, x: number, from: number, to: number) => {
            if (!square) return tr.arc(x, yFE + q, q, from, to);
            if (from > 0) return tr.to(x - q, yFE);
            return tr.to(x + q, yFE).to(to < -90 ? x - q : x, yFE);
        };
        const tr = new Trace(x1, yE);
        lid(tr, x1, square).to(x2, yL);
        endTop(tr, x2, false);
        lid(tr, x3, square).to(x4, yL);
        endTop(tr, x4, true).to(x5, yE).to(x5, yFE);
        endFloor(relief(tr, x5, 270, 180), x4, x5);
        longFloor(relief(tr, x4, 0, -180), x3);
        endFloor(relief(tr, x3, 0, -180), x2, x3);
        longFloor(relief(tr, x2, 0, -180), x1);
        return relief(tr, x1, 0, -90).to(0, yFE - rise).to(0, yE + rise).to(x1, yE).segs;
    };
    const outline = edge(false), print = edge(true);

    /* The hand hole, open at the handle's crease, and the two windows the hooks go through. */
    const lids = [x1, x3], ends = [x2 + W / 2, x4 + W / 2];
    const grip = (c: number) => new Trace(c - u.gripW / 2, yF).arc(c - u.gripW / 2 + u.gripR, yF - u.gripH + u.gripR, u.gripR, 180, 270)
        .arc(c + u.gripW / 2 - u.gripR, yF - u.gripH + u.gripR, u.gripR, 270, 360).to(c + u.gripW / 2, yF).segs;
    const w = u.head + t;
    const window = (a: number) => new Trace(a, yF).arc(a + u.headR, yF - w + u.headR, u.headR, 180, 270)
        .arc(a + w - u.headR, yF - w + u.headR, u.headR, 270, 360).to(a + w, yF).to(a, yF).segs;
    const box = (a: number, y: number, bw: number, bh: number) => new Trace(a + bw, y).to(a + bw, y + bh).to(a, y + bh).to(a, y).to(a + bw, y).segs;

    /* A hook in an end top, hinged on the wall under it: its tongue, its body and the head its slot frees. `s` is 1 or -1. */
    const yHead = yE - u.headRise, sr = slot / 2, tongueIn = u.tongue * TAN;
    const hook = (c: number, s: 1 | -1) => {
        const X = (v: number) => c + s * v, A = (deg: number) => (s > 0 ? deg : 180 - deg);
        const tr = new Trace(X(-u.hookHalf + tongueIn), yE + u.tongue).to(X(-u.hookHalf), yE);
        const tip = u.head - sr, top = yHead - u.head;
        tr.arc(X(-u.hookHalf + r), top + r, r, A(180), A(270)).arc(X(tip - u.headR), top + u.headR, u.headR, A(-90), A(0))
            .arc(X(tip - u.headR), yHead - u.headR, u.headR, A(0), A(90)).arc(X(u.hookHalf - r), yHead + r, r, A(-90), A(0))
            .to(X(u.hookHalf), yE).to(X(u.hookHalf - tongueIn), yE + u.tongue);
        const neck = new Trace(X(sr + r), yHead).to(X(tip - u.headR), yHead).segs;
        const groove = new Trace(X(-sr), yHead).arc(X(sr + r), yHead + r, r, A(-90), A(-180))
            .arc(c, yHead + u.hookSlotLength - sr, sr, A(0), A(180)).to(X(-sr), yHead).segs;
        return { tr: tr.segs, neck, groove };
    };
    const hooks = [hook(ends[0], 1), hook(ends[1], -1)];

    /* The slots down an end floor and its divider, and the divider's hole, whose left side is a crease. On a low box of thick board the hole is
       lower than the board: nothing is left of it on C-flute 20 high, and on AC the page draws it upwards from the crease, as here. */
    const holeH = u.holeH - t;
    const floorSlot = (c: number) => new Trace(c - sr, yDE).to(c - sr, yFE + sr).arc(c, yFE + sr, sr, 180, 360).to(c + sr, yDE).to(c - sr, yDE).segs;
    const wallSlot = (c: number) => new Trace(c - sr, yDE + holeH).to(c - sr, yBE - u.cross - sr).arc(c, yBE - u.cross - sr, sr, 180, 0).to(c + sr, yDE + holeH).to(c - sr, yDE + holeH).segs;
    const endHole = (c: number) => new Trace(c - u.holeW / 2, yDE).to(c + u.holeW / 2, yDE).to(c + u.holeW / 2, yDE + holeH).to(c - u.holeW / 2, yDE + holeH).segs;

    const cut = {
        outline,
        grips: lids.map((a) => grip(a + L / 2)),
        windows: lids.flatMap((a) => [window(a + u.windowAt), window(a + L - u.windowAt - w)]),
        holes: lids.flatMap((a) => [box(a + u.third - u.holeW, yDL, u.holeW, u.holeH), box(a + L - u.third, yDL, u.holeW, u.holeH)]),
        endHoles: ends.map(endHole), floorSlots: ends.map(floorSlot), wallSlots: ends.map(wallSlot), hooks,
    };

    const chord = reliefChord(q, STEP);
    const across = (y: number, stops: number[]) => {
        const out: Score[] = [];
        for (let i = 0; i + 1 < stops.length; i += 2) out.push([stops[i], y, stops[i + 1], y]);
        return out;
    };
    const lidScores = (a: number) => {
        const m = a + L / 2, wa = a + u.windowAt;
        return across(yF, [a + u.notch, wa, wa + w, m - u.gripW / 2, m - u.gripW / 2, m + u.gripW / 2, m + u.gripW / 2, a + L - u.windowAt - w, a + L - u.windowAt, a + L - u.notch]);
    };
    const topScores = (c: number, a: number, b: number): Score[] => [...across(yE, [a + STEP, c - u.hookHalf, c + u.hookHalf, b]),
        [c - u.hookHalf + tongueIn, yE + u.tongue, c + u.hookHalf - tongueIn, yE + u.tongue], [c - u.hookHalf, yE - END, c + u.hookHalf, yE - END]];
    const scores: Score[] = [
        [x1, yFE, x1, yE], [x2, yL, x2, yFE], [x3, yL, x3, yFE], [x4, yL, x4, yFE],
        ...lids.flatMap((a): Score[] => [[a, yL, a + L, yL], [a + chord, yFL, a + L - chord, yFL], ...lidScores(a),
            ...across(yDL, [a + q, a + u.third - u.holeW, a + u.third, a + L - u.third, a + L - u.third + u.holeW, a + L - q])]),
        ...topScores(ends[0], x2, x3 - STEP), ...topScores(ends[1], x4, x4 + W - STEP),
        ...ends.flatMap((c, i): Score[] => {
            const [a, b] = i ? [x4, x5] : [x2, x3], s = i ? -1 : 1;
            return [[a, yFE, c, yFE], [c, yFE, b, yFE], ...across(yDE, [a + q, c - u.holeW / 2, c + u.holeW / 2, b - q]),
                ...(Math.abs(holeH) > EPS ? [[c - u.holeW / 2, yDE, c - u.holeW / 2, yDE + holeH] as Score] : []), [c - s * sr, yHead - u.head, c - s * sr, yHead]];
        }),
    ];
    return {
        printEdge: (b: number) => printEdgeOf(print, b),
        width: x5, height: Math.max(yBL, yBE), rules: u, cut, scores, x: [x1, x2, x3, x4, x5] as const, ends,
        y: { yTop, yF, yL, yE, yFE, yFL, yDL, yBL, yDE, yBE, yHead },
    };
}
export type SixGridDrawing = ReturnType<typeof sixGridDrawing>;

/** The pieces are for the fold and the safe line: their rounds need no more points than this (mm off the arc). */
const FACE_SAG = .02;

/** One closed polygon per piece of board between creases, and the crease each hangs on. */
export function sixGridFaces(d: SixGridDrawing, board: SixGridBoard) {
    const { rules: u, y } = d, [x1, x2, x3, x4, x5] = d.x;
    const { t, room, relief: q, slot, step: STEP, cross: CROSS } = board, FOOT = CROSS, r = u.corner, sr = slot / 2, holeH = Math.max(0, u.holeH - t), ti = u.tongue * TAN;
    const yFoot = y.yF - room, chord = reliefChord(q, STEP), sweep = Math.asin(Math.max(0, q - STEP) / q) / DEG;
    const P = (px: number, py: number): Pt => ({ x: px, y: py });
    const ring = (tr: Trace) => sampled(tr.segs, FACE_SAG).slice(0, -1);
    const faces: Record<string, Pt[]> = {
        glue: [P(x1, y.yE), P(0, y.yE + u.glue * GLUE_TAN), P(0, y.yFE - u.glue * GLUE_TAN), P(x1, y.yFE)],
    };
    const hinges: Record<string, Score> = { glue: [x1, y.yE, x1, y.yFE] };

    [x1, x3].forEach((a, i) => {
        const n = i ? 3 : 1, b = a + (x2 - x1), l = a + STEP, k = b - STEP, na = a + u.notch, nb = b - u.notch, yNeck = yFoot + u.hookHalf + STEP;
        faces[`wall-${n}`] = [P(a, y.yL), P(b, y.yL), P(b, y.yFL), P(a, y.yFL)];
        faces[`lid-${n}`] = ring(new Trace(a, y.yL).to(a, yNeck).to(l, yNeck - STEP).arc(l + r, yFoot + r, r, 180, 270).to(na, yFoot).to(na, y.yF)
            .to(nb, y.yF).to(nb, yFoot).arc(k - r, yFoot + r, r, 270, 360).to(k, yNeck - STEP).to(b, yNeck).to(b, y.yL).to(a, y.yL));
        hinges[`lid-${n}`] = [a, y.yL, b, y.yL];
        // The handle between its feet; the hand hole and the windows are open at its crease.
        const rise = yFoot - FOOT, R = u.handleR, small = r * TAN + r / COS, big = (rise - (y.yTop + R)) * TAN + R / COS;
        const tr = new Trace(na, y.yF).arc(na - FOOT, yFoot, FOOT, 0, -90).arc(l + small, rise - r, r, 90, 180 + LEAN)
            .arc(l + big, y.yTop + R, R, 180 + LEAN, 270).arc(k - big, y.yTop + R, R, 270, 360 - LEAN)
            .arc(k - small, rise - r, r, -LEAN, 90).arc(nb + FOOT, yFoot, FOOT, 270, 180).to(nb, y.yF);
        const w = u.head + t, m = (a + b) / 2;
        for (const [c0, cw, ch, cr] of [[b - u.windowAt - w, w, w, u.headR], [m - u.gripW / 2, u.gripW, u.gripH, u.gripR], [a + u.windowAt, w, w, u.headR]]) {
            tr.to(c0 + cw, y.yF).arc(c0 + cw - cr, y.yF - ch + cr, cr, 0, -90).arc(c0 + cr, y.yF - ch + cr, cr, 270, 180).to(c0, y.yF);
        }
        faces[`handle-${n}`] = ring(tr.to(na, y.yF));
        hinges[`handle-${n}`] = [na, y.yF, nb, y.yF];
        faces[`floor-${n}`] = ring(new Trace(a + chord, y.yFL).to(b - chord, y.yFL).arc(b, y.yFE + q, q, 180 + sweep, 180)
            .to(b - q, y.yDL).to(a + q, y.yDL).to(a + q, y.yFE + q).arc(a, y.yFE + q, q, 0, -sweep));
        hinges[`floor-${n}`] = [a + chord, y.yFL, b - chord, y.yFL];
        // A slot less deep than its two rounds together (6 mm on 9 mm board) keeps the smaller round here, so that the piece does not cross itself.
        const s = CROSS / 2, e = Math.max(0, Math.min(r, u.cross - s)), dv = new Trace(b - q, y.yDL).arc(b - q - r, y.yBL - r, r, 0, 90);
        for (const c of [b - u.third, a + u.third]) dv.arc(c + s + e, y.yBL - e, e, 90, 180).arc(c, y.yBL - u.cross + s, s, 0, -180).arc(c - s - e, y.yBL - e, e, 0, 90);
        dv.arc(a + q + r, y.yBL - r, r, 90, 180).to(a + q, y.yDL);
        for (const c of [a + u.third - u.holeW, b - u.third]) dv.to(c, y.yDL).to(c, y.yDL + u.holeH).to(c + u.holeW, y.yDL + u.holeH).to(c + u.holeW, y.yDL);
        faces[`divider-${n}`] = ring(dv.to(b - q, y.yDL));
        hinges[`divider-${n}`] = [a + q, y.yDL, b - q, y.yDL];
    });

    [x2, x4].forEach((a, i) => {
        const n = i ? 4 : 2, b = i ? x5 : x3, c = d.ends[i], s = i ? -1 : 1, W = 2 * (c - a), hh = u.hookHalf;
        const X = (v: number) => c + s * v, A = (deg: number) => (s > 0 ? deg : 180 - deg);
        const top = y.yHead - u.head, tip = u.head - sr, bend = y.yE - 2 * STEP;
        faces[`wall-${n}`] = [P(a, y.yE), P(c - hh, y.yE), P(c - hh + ti, y.yE + u.tongue), P(c + hh - ti, y.yE + u.tongue), P(c + hh, y.yE), P(b, y.yE), P(b, y.yFE), P(a, y.yFE)];
        // The hook's outline from its left foot to its right one, as the end top is cut around it.
        const around = new Trace(X(-hh), y.yE).arc(X(-hh + r), top + r, r, A(180), A(270)).arc(X(tip - u.headR), top + u.headR, u.headR, A(-90), A(0))
            .arc(X(tip - u.headR), y.yHead - u.headR, u.headR, A(0), A(90)).arc(X(hh - r), y.yHead + r, r, A(-90), A(0)).to(X(hh), y.yE);
        const lean = u.topLean, tan = Math.tan(lean * DEG), R = u.topR, cy = y.yE - u.third + R, from = at({ x: a + STEP, y: y.yL }, STEP, lean);
        const cx = from.x + (from.y - (cy - R * Math.sin(lean * DEG))) * tan + R * Math.cos(lean * DEG), m = 2 * a + W, end = Math.min(b, a + W - STEP);
        const cutout = sampled(around.segs, FACE_SAG);
        faces[`end-top-${n}`] = [
            ...sampled(new Trace(a + STEP, y.yE).arc(cx, cy, R, 180 + lean, 270).arc(m - cx, cy, R, 270, 360 - lean).to(end, y.yE).segs, FACE_SAG),
            ...(s > 0 ? cutout.reverse() : cutout),
        ];
        hinges[`end-top-${n}`] = [a + STEP, y.yE, end, y.yE];
        faces[`hook-${n}`] = [P(c - hh + ti, y.yE + u.tongue), P(c - hh, y.yE), P(c - hh, bend), P(c + hh, bend), P(c + hh, y.yE), P(c + hh - ti, y.yE + u.tongue)];
        hinges[`hook-${n}`] = [c - hh + ti, y.yE + u.tongue, c + hh - ti, y.yE + u.tongue];
        faces[`hook-top-${n}`] = ring(new Trace(X(-hh), bend).arc(X(-hh + r), top + r, r, A(180), A(270)).to(X(-sr), top)
            .arc(c, y.yHead + u.hookSlotLength - sr, sr, A(180), A(0)).arc(X(sr + r), y.yHead + r, r, A(180), A(270))
            .arc(X(hh - r), y.yHead + r, r, A(-90), A(0)).to(X(hh), bend).to(X(-hh), bend));
        hinges[`hook-top-${n}`] = [c - hh, bend, c + hh, bend];
        faces[`hook-head-${n}`] = ring(new Trace(X(-sr), top).arc(X(tip - u.headR), top + u.headR, u.headR, A(-90), A(0))
            .arc(X(tip - u.headR), y.yHead - u.headR, u.headR, A(0), A(90)).to(X(-sr), y.yHead).to(X(-sr), top));
        hinges[`hook-head-${n}`] = [X(-sr), top, X(-sr), y.yHead];
        const fl = new Trace(a, y.yFE).to(b, y.yFE);
        faces[`floor-${n}`] = ring(fl.arc(b, y.yFE + q, q, 270, 180).to(b - q, y.yDE).to(c + sr, y.yDE).arc(c, y.yFE + sr, sr, 0, -180).to(c - sr, y.yDE)
            .to(a + q, y.yDE).to(a + q, y.yFE + q).arc(a, y.yFE + q, q, 0, -90));
        hinges[`floor-${n}`] = [a, y.yFE, b, y.yFE];
        // The slot's round is cut off at the hole's foot where the board leaves it no straight sides (AC-flute 20 high).
        const w = u.holeW / 2, yh = y.yDE + holeH, ySlot = y.yBE - u.cross - sr, off = Math.asin(Math.min(1, Math.max(0, yh - ySlot) / sr)) / DEG;
        faces[`divider-${n}`] = ring(new Trace(b - q, y.yDE).arc(b - q - r, y.yBE - r, r, 0, 90).arc(a + q + r, y.yBE - r, r, 90, 180).to(a + q, y.yDE)
            .to(c - w, y.yDE).to(c - w, yh).to(c - sr * Math.cos(off * DEG), yh).arc(c, ySlot, sr, 180 - off, off).to(c + sr * Math.cos(off * DEG), yh)
            .to(c + w, yh).to(c + w, y.yDE).to(b - q, y.yDE));
        hinges[`divider-${n}`] = [a + q, y.yDE, b - q, y.yDE];
        // No tab where the hole is no higher than the board.
        if (holeH > EPS) {
            faces[`divider-tab-${n}`] = [P(c - w, y.yDE), P(c + w, y.yDE), P(c + w, yh), P(c - w, yh)];
            hinges[`divider-tab-${n}`] = [c - w, y.yDE, c - w, yh];
        }
        hinges[`wall-${n}`] = [a, y.yL, a, y.yFE];
    });
    hinges['wall-3'] = [x3, y.yL, x3, y.yFE];
    return { faces, hinges };
}
