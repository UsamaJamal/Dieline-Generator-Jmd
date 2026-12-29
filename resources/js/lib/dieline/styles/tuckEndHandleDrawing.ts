import type { Pt } from '@/types/design';

/**
 * Pacdora 112043 (tuck end box with handle) as a drawing for any size and board.
 *
 *   [roof tab] [roof 1 ] [gusset 2] [roof 3 + tuck] [gusset 4]     gable top: the roofs meet at a ridge,
 *   [glue    ] [wall 1 ] [wall 2  ] [wall 3       ] [wall 4  ]     the tuck goes over it and down roof 1
 *              [lock 1 ] [dust 2  ] [lock 3       ] [dust 4  ]     1-2-3 lock bottom
 *
 * Every part is a rule in the Manufacture length, width and height and the board, read off
 * Pacdora's own DXF exports (docs/pacdora-reverse-engineering/tuck-end-handle-112043.md).
 * Walls 1 and 3 are `L` wide, wall 2 is `W` wide, wall 4 is one `last` narrower; all are `H` high
 * between the bottom crease and the roof crease.
 *
 * The drawing is made with y up from the sheet's bottom edge, as the DXF has it, and turned
 * over to the editor's y down at the end.
 */

/** What a board changes in the drawing. */
export type TuckEndHandleBoard = {
    /** Caliper. */
    t: number;
    /** The tuck crease stands this far above the roof's own edge: the two boards of the ridge. */
    ridge: number;
    /** Wall 4 is this much narrower than `W`, clear of the glue joint. */
    last: number;
    /** A bottom flap's side stands this far in from the wall crease. */
    inset: number;
    /** The glue flap stops this far short of the roof crease. */
    glueStop: number;
    /** The round relief at each end of a bottom crease: its radius and how far it cuts into the wall. */
    relief: { r: number; h: number };
    /** A lock tongue is this much narrower than its notch, each side. */
    fit: number;
    /** The thumb tab's slit: this much longer than the tab each side, with a nick of this size at each end. */
    slitPlay: number;
    slitNick: number;
    bleedMm: number;
};

export type TuckEndHandleRules = {
    /** Side glue flap width. */
    glue: number;
    /** The glue flap's ends, and the foot of the roof's glue tab, rise this much per millimetre of width: tan 15° unless the box is low. */
    glueSlope: number;
    /** Width of the glue tab beside roof 1. */
    tab: number;
    /** Height of a roof panel, and of the tuck flap beyond the ridge. */
    roof: number;
    /** A gusset is cut down to this height above the roof crease. */
    notch: number;
    /** The handle slot: width, height, corner radius. */
    slotW: number;
    slotH: number;
    slotR: number;
    /** Corner radius of the tuck flap. */
    tuckR: number;
    /** Radius of the thumb tab in the tuck flap. */
    thumbR: number;
    /** The thumb tab's straight side is this far below the tuck's edge. */
    thumbDrop: number;
    /** The slit for the thumb tab is this far above the roof crease. */
    slit: number;
    /** A lock tongue reaches this far past the middle of the bottom. */
    lock: number;
    /** Corner radius of the lock tongues and of the ears between two notches. */
    lockR: number;
    /** Corner radius of the dust flaps, of the two end ears of lock flap 1 and of a lone tongue: none on a narrow ear. */
    endR: number;
    /** The bottom crease stands this far above the sheet's lower edge. */
    depth: number;
    /** Where the first ear of lock flap 1 ends, from the wall crease. */
    ears: number[];
    /** The notches of lock flap 1, each [start, end] from the wall crease, left to right. */
    notches: [number, number][];
    /** Depth of a dust flap below the bottom crease. */
    dust: number;
    /** Set in the Details panel only. The handle slots' foot above the roof's own edge line: `notch` when not set. */
    slotRise?: number;
};

const DEG = Math.PI / 180;
const TAN15 = Math.tan(15 * DEG);
const EPS = 1e-9;
const roundTo = (v: number, step: number) => Math.round(v / step + EPS) * step;

/**
 * Pacdora's own sizing of every part, in Manufacture millimetres. Each rule is exact on every
 * reference export (11 sizes, 16 stocks) and on the editor's drawing at the sizes of the range sweep
 * of 24 December 2026 (fixtures/dielines/sweeps/tuck-end-box-coffee-112043.json). Where a rule steps,
 * the comment says between which read sizes the step lies.
 */
export function tuckEndHandleRules(L: number, W: number, H: number, board: TuckEndHandleBoard): TuckEndHandleRules {
    // A third of the height and never less than three quarters of the width (the roofs must meet), but
    // never more than nine tenths of the height. The cap was read at H 20, 30 and 47 (W 60.6): 18, 27, 42.
    const roof = Math.min(Math.round(.9 * H + EPS), Math.max(Math.round(H / 3 + EPS), Math.round(.75 * W + EPS)));
    const notch = roof / 2 + board.ridge;
    const slotH = Math.round(roof / 4 + EPS);
    // The handle: two thirds of the length less 7/60 of the roof, before rounding. Read at 17 roofs from
    // 18 to 333 and 14 lengths from 20 to 400; two of them (roof 27 and 117 at L 120.6) fall on a half step
    // and round up. The thumb tab is three tenths of it, and the tuck's corners are never rounder than that.
    // On a box so high and narrow that nothing is left there is no slot, and the tuck's corners are square (20 x 20 from
    // H 400, 40 x 30 from 800; 29 December 2026).
    const reach = Math.max(0, 2 * L / 3 - 7 * roof / 60);
    const slotW = roundTo(reach, .5);
    // A thumb tab is never under 3 mm (read at L 20 and 25).
    const thumbR = Math.max(3, roundTo(.3 * reach, .5)) / 2;
    const fifth = Math.round(roof / 5 + EPS);
    const tuckR = Math.min(fifth, Math.round(.3 * reach + EPS));
    const thumbDrop = thumbFall(roof, fifth, roof / 2 - thumbR);

    // The lock: a quarter of the width to the half millimetre under 32 mm (read at every millimetre from
    // 20 to 31), then a fifth of the width rounded down plus 4 (32 to 94.9), held at 22 (97.5 to 110) until
    // a fifth of the width, rounded, is more (112.5: 23, 117.5 to 120.6: 24).
    const lock = W < 32 ? roundTo(W / 4, .5) : Math.max(Math.round(W / 5 + EPS), Math.min(22, Math.floor(W / 5 + EPS) + 4));
    const lockR = Math.round(lock / 4 + EPS);
    // Lock flap 1: an ear at each end, half the width wide and never more than a third of the length.
    const side = roundTo(Math.min(W / 2, L / 3), .5);
    const ear = side - .5 + board.inset;
    // More notches on a long box: two from 2.2 widths, three from 3.75, four from 6 (L / W read at 2.15 | 2.2,
    // 3.7 | 3.75, 5.95 | 6; four was the most, read up to 20 widths). A notch is the same share of the space
    // between the end ears as a tongue, to the millimetre; the ears between them share the rest.
    const count = L > 6 * W - EPS ? 4 : L > 3.75 * W - EPS ? 3 : L > 2.2 * W - EPS ? 2 : 1;
    const open = L - 2 * ear;
    const wide = count === 1 ? open : Math.round(open / (2 * count - 1) + EPS);
    const between = count === 1 ? 0 : (open - count * wide) / (count - 1);
    const notches = Array.from({ length: count }, (_, i): [number, number] => [ear + i * (wide + between), ear + i * (wide + between) + wide]);
    // A dust flap is as deep as its ear is wide and two fifths of the space between the two end ears again,
    // to the millimetre (read at 25 lengths from 20 to 120.6; the step lies between L 64.2 and 64.3 at W 60.6,
    // and between W 75.9 and 76.5 at L 120.6), and no deeper than the lock flaps. It passes them by under a
    // millimetre where its ear and the lock, rounded up to the millimetre, come to more: on a lock of 10 mm or
    // less (widths under 35; flush from 35.8 to 53.9) with a sixth of the space no less than the lock
    // (space read at 32 | 33 on a 5.5 lock, 38 | 39 on 6.5, 44 | 45 on 7.5, 56.9 | 57 on 10).
    const flush = W / 2 + lock;
    const space = L - 2 * side;
    const past = ear + Math.min(Math.round(lock + EPS), Math.round(space / 6 + EPS), 10);
    // It is measured from the ear as the board draws it: 11.55 at an ear of 8.55 (0.9 mm N-flute, 25 x 25 x 25) and 12 at
    // one of 9 (custom corrugated board of 1 mm there), 19.55 and 20 at 100 x 25 x 25 (28 December 2026).
    const dust = Math.min(ear + Math.round(.4 * space + EPS), Math.max(flush, past));
    // A low box has flatter ends on its glue flap: its outer edge is never shorter than the roof and 0.1 mm
    // (read at H 20, 22, 25, 30, 40, 47, 50 and 60 with 0.5 mm board; 15° from H 69.5 up). The foot of the
    // roof's glue tab has the same slope. The 0.1 mm is the relief's radius less twice its depth: 0.25 at 0.9 mm N-flute
    // and 0.4 on custom corrugated board of 1 mm (25 x 25 x 25, 28 December 2026).
    const glue = glueWidth(L, W, board);
    const glueSlope = Math.min(TAN15, Math.max(0, H - board.glueStop + board.relief.h - board.relief.r - roof) / 2 / glue);
    // The corners at the two ends of the bottom (the end ears, a lone tongue and the dust flaps) are square
    // on an ear under 11 mm (6.5 to 10.5 read square, 11 and up round), and never so round that under a
    // millimetre of the dust flap's sloping side is left (33 x 33: 2 for 3; 34.5 x 34.5: 3).
    const fits = Math.floor((dust - ear - 1) / (1 + Math.sin(15 * DEG)) + EPS);
    const endR = side < 11 ? 0 : Math.max(0, Math.min(lockR, fits));
    return {
        glue, glueSlope, tab: Math.floor(W / 2 * notch / roof + EPS), roof, notch,
        slotW, slotH, slotR: Math.min(roundTo(slotH / 3, .5), slotW / 2),
        tuckR, thumbR, thumbDrop, slit: roundTo(thumbDrop + thumbR / 4, .5),
        lock, lockR,
        endR,
        depth: Math.max(W / 2 + lock, dust), ears: [ear], notches, dust,
    };
}

/**
 * How far below the tuck's edge the thumb cut sits: a fifth of the roof and 5 mm at least (a 22 mm roof: 5),
 * less where the cut would reach past the middle of the tuck, where its handle slot begins (read at L 220
 * to 340 with a 67 mm roof, and at H 30, 47 and 50). A cut too wide to stay clear of the slot at all sits a
 * tenth of the roof down, 5 mm at least (roofs of 15, 18, 20, 23, 36 and 45: 5; 67: 7; 75 and 82: 8; 90: 9;
 * 100: 10).
 */
function thumbFall(roof: number, fifth: number, room: number) {
    return room < 0 ? Math.max(5, Math.round(roof / 10 + EPS)) : Math.min(Math.max(5, fifth), room);
}

/**
 * The glue flap's width steps with the four walls together, as drawn (the last one short by its inset): 13
 * under 250 mm, then 16, 19 from 500, 25 from 600, 35 from 700 and 45 from 800. Read on 0.5 mm board with
 * the walls at 249.7 | 250.1, 499.9 | 500.7, 599.7 | 600.7, 699.9 | 700.7 and 799.7 | 800.7. It is never
 * wider than the width less 1.5 mm (W 20, 30 and 40).
 */
function glueWidth(L: number, W: number, board: TuckEndHandleBoard) {
    const walls = 2 * (L + W) - board.last;
    const step = walls > 800 ? 45 : walls > 700 ? 35 : walls > 600 ? 25 : walls > 500 ? 19 : walls > 250 ? 16 : 13;
    return Math.min(step, W - 1.5);
}

/** A straight cut, or an arc about `c` from one angle to another (degrees, y up, anticlockwise positive). */
export type Seg = { a: Pt; b: Pt; c?: Pt; r?: number; from?: number; to?: number };

const at = (c: Pt, r: number, deg: number): Pt => ({ x: c.x + r * Math.cos(deg * DEG), y: c.y + r * Math.sin(deg * DEG) });

/** A run of cuts, each starting where the last ended. */
class Trace {
    readonly segs: Seg[] = [];
    constructor(public cur: Pt) {}
    to(x: number, y: number) {
        const b = { x, y };
        if (Math.hypot(b.x - this.cur.x, b.y - this.cur.y) > 1e-9) this.segs.push({ a: this.cur, b });
        this.cur = b;
        return this;
    }
    /** An arc that starts at the current point. */
    arc(cx: number, cy: number, r: number, from: number, to: number) {
        const c = { x: cx, y: cy };
        const b = at(c, r, to);
        this.segs.push({ a: this.cur, b, c, r, from, to });
        this.cur = b;
        return this;
    }
    add(segs: Seg[]) {
        for (const s of segs) {
            if (s.c) this.segs.push({ ...s, a: this.cur });
            else this.to(s.b.x, s.b.y);
            this.cur = s.b;
        }
        return this;
    }
}

/** Points along a run, arcs within 0.0005 mm of their chords. The first point is left out. */
function sample(segs: Seg[]): Pt[] {
    const out: Pt[] = [];
    for (const s of segs) {
        if (s.c) {
            const sweep = (s.to! - s.from!) * DEG;
            const n = Math.max(8, Math.ceil(Math.abs(sweep) / Math.sqrt(8 * .0005 / s.r!)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.r!, s.from! + (s.to! - s.from!) * i / n));
        }
        out.push(s.b);
    }
    return out;
}

/**
 * The print edge: a run of cuts moved out by `b`. A line moves along its normal and meets the next
 * one where the two cross, a line that the crossings leave no room for drops out, a corner sharper
 * than a mitre limit of 4 is cut off square, and a rounded corner becomes two quadratic curves on
 * the wider arc, as in Pacdora's export.
 */
function grow(segs: Seg[], b: number): Pt[] {
    type Line = { a: Pt; b: Pt; d: Pt };
    type Curve = Seg & { trimStart?: Line; trimEnd?: Line };
    const moved: (Line | Curve)[] = segs.map(s => {
        if (s.c) return { ...s };
        const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
        const d = { x: (s.b.x - s.a.x) / len, y: (s.b.y - s.a.y) / len };
        return { a: { x: s.a.x - d.y * b, y: s.a.y + d.x * b }, b: { x: s.b.x - d.y * b, y: s.b.y + d.x * b }, d };
    });
    const isLine = (e: Line | Curve): e is Line => 'd' in e;
    const cross = (p: Line, q: Line): Pt | null => {
        const c = p.d.x * q.d.y - p.d.y * q.d.x;
        if (Math.abs(c) < 1e-9) return null;
        const u = ((q.a.x - p.a.x) * q.d.y - (q.a.y - p.a.y) * q.d.x) / c;
        return { x: p.a.x + u * p.d.x, y: p.a.y + u * p.d.y };
    };
    const along = (l: Line, from: Pt, to: Pt) => (to.x - from.x) * l.d.x + (to.y - from.y) * l.d.y;
    // A short line turns round once its neighbours have moved out past it: it is gone, and they meet
    // each other. A rounded corner beside it is then cut where the other line crosses its curve.
    for (let i = 0; i < moved.length; i++) {
        const n = moved.length, prev = moved[(i + n - 1) % n], cur = moved[i], next = moved[(i + 1) % n];
        if (!isLine(cur)) continue;
        const from = isLine(prev) ? cross(prev, cur) : cur.a, to = isLine(next) ? cross(cur, next) : cur.b;
        if (!from || !to || (!isLine(prev) && !isLine(next)) || along(cur, from, to) >= 0) continue;
        if (!isLine(prev)) prev.trimEnd = next as Line;
        if (!isLine(next)) next.trimStart = prev as Line;
        moved.splice(i, 1);
        i = Math.max(-1, i - 2);
    }
    /** A rounded corner as two quadratic curves, each over half the sweep, their middle points on the tangents. */
    const curve = (s: Curve): Pt[] => {
        const R = s.r! + b, half = (s.to! - s.from!) / 2;
        const points = [at(s.c!, R, s.from!)];
        for (const start of [s.from!, s.from! + half]) {
            const p0 = at(s.c!, R, start), p1 = at(s.c!, R / Math.cos(half / 2 * DEG), start + half / 2), p2 = at(s.c!, R, start + half);
            for (let k = 1; k <= 64; k++) {
                const u = k / 64, v = 1 - u;
                points.push({ x: v * v * p0.x + 2 * u * v * p1.x + u * u * p2.x, y: v * v * p0.y + 2 * u * v * p1.y + u * u * p2.y });
            }
        }
        const side = (l: Line, p: Pt) => (p.x - l.a.x) * l.d.y - (p.y - l.a.y) * l.d.x;
        const cut = (l: Line, i: number): Pt => {
            const u = side(l, points[i]) / (side(l, points[i]) - side(l, points[i + 1]));
            return { x: points[i].x + u * (points[i + 1].x - points[i].x), y: points[i].y + u * (points[i + 1].y - points[i].y) };
        };
        const crossing = (l: Line, i: number) => side(l, points[i]) * side(l, points[i + 1]) <= 0;
        let first = 0, last = points.length - 1, head: Pt[] = [], tail: Pt[] = [];
        if (s.trimStart) {
            const i = points.findIndex((_, k) => k < points.length - 1 && crossing(s.trimStart!, k));
            if (i >= 0) { head = [cut(s.trimStart, i)]; first = i + 1; }
        }
        if (s.trimEnd) {
            for (let i = points.length - 2; i >= first; i--) {
                if (crossing(s.trimEnd, i)) { tail = [cut(s.trimEnd, i)]; last = i; break; }
            }
        }
        return [...head, ...points.slice(first, last + 1), ...tail];
    };
    const out: Pt[] = [];
    for (let i = 0; i < moved.length; i++) {
        const s = moved[i], next = moved[(i + 1) % moved.length];
        if (!isLine(s)) {
            // The curve's first point is the end of the line before it, unless that line was cut by the curve.
            out.push(...curve(s).slice(s.trimStart ? 0 : 1));
            continue;
        }
        if (!isLine(next)) {
            if (!next.trimStart) out.push(s.b);
            continue;
        }
        const turn = s.d.x * next.d.y - s.d.y * next.d.x, cos = s.d.x * next.d.x + s.d.y * next.d.y;
        const meet = cross(s, next);
        if (!meet) { out.push(s.b); continue; }
        // The run goes clockwise: a right turn is an outside corner. Its mitre is 1 / sin(half the corner).
        if (turn < 0 && Math.sqrt(2 / (1 + cos)) > 4) out.push(s.b, next.a);
        else out.push(meet);
    }
    return out;
}

export type TuckEndHandleDrawing = {
    width: number;
    height: number;
    bleedMm: number;
    rules: TuckEndHandleRules;
    /** The outline, then the three handle slots: closed. Editor coordinates (y down). */
    cut: Pt[][];
    /** The thumb tab's slit and the thumb tab's own cut: open lines. */
    openCut: Pt[][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, [number, number, number, number]>;
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    /** The print edge at `bleedMm`, and the outline it is grown from. */
    bleed: Pt[];
    printEdge: (bleed: number) => Pt[];
    /** The wall creases and levels the drawing is built on (y down). */
    x: [number, number, number, number, number];
    y: { tuckTop: number; tuckCrease: number; roofTop: number; roofCrease: number; bottomCrease: number };
};

export function tuckEndHandleDrawing(L: number, W: number, H: number, board: TuckEndHandleBoard, rules = tuckEndHandleRules(L, W, H, board)): TuckEndHandleDrawing {
    const { ridge, last, inset, glueStop, fit } = board;
    const { r: rr, h: rh } = board.relief;
    // The relief is a circle centred below the crease: `drop` below it, cutting it `chord` either side.
    const drop = rr - rh, chord = Math.sqrt(rr * rr - drop * drop), chordDeg = Math.asin(drop / rr) / DEG;
    const { glue: g, glueSlope, tab, roof, notch, slotW, slotH, slotR, tuckR, thumbR, lock, lockR, endR, ears, notches, dust } = rules;

    const x1 = Math.max(g, tab), x2 = x1 + L, x3 = x2 + W, x4 = x3 + L, x5 = x4 + W - last;
    // Bottom to top: lock flap ends, lock notch level, relief centres, bottom crease, roof crease, roof edge, tuck crease, tuck edge.
    const yB = rules.depth, yL = yB - W / 2 - lock, yN = yB - W / 2, yc = yB - drop, yT = yB + H, yR = yT + roof, yC = yR + ridge, yE = yC + roof;
    const yNotch = yT + notch;
    // A gusset's creases run from the wall corners towards the point of the roof, as far as the notch.
    const reach = W / 2 * notch / roof;
    const fall = (roof - notch) / reach;

    /* The glue tab beside roof 1: the mirror image of a gusset's outer triangle, `tab` wide. */
    const tabFold: Pt = { x: x1 - tab, y: yT + tab * roof / (W / 2) };
    const roofTab = () => new Trace({ x: x1, y: yT }).to(x1 - tab, yT + tab * glueSlope).to(x1 - tab, yR - tab * fall).to(x1, yR).segs;

    /* The tuck flap: sides leaning in 5°, round corners. */
    const lean = 5;
    const run = (roof - tuckR + tuckR * Math.sin(lean * DEG)) / Math.cos(lean * DEG);
    const tuckIn = run * Math.sin(lean * DEG) + tuckR * Math.cos(lean * DEG);
    const tuck = () => new Trace({ x: x3, y: yC })
        .to(x3 + run * Math.sin(lean * DEG), yC + run * Math.cos(lean * DEG)).arc(x3 + tuckIn, yE - tuckR, tuckR, 180 - lean, 90)
        .to(x4 - tuckIn, yE).arc(x4 - tuckIn, yE - tuckR, tuckR, 90, lean).to(x4, yC).segs;

    /* A dust flap from its sloping side (15° past the fold line of the lock ear) round to its straight side. */
    const yD = yB - dust;
    const dustSlope = (yB - ears[0] - yD - endR - endR * Math.sin(15 * DEG)) / Math.cos(15 * DEG);
    const dustFlap = (from: number, slopeTo: number, straight: number, dir: 1 | -1) => {
        // dir 1: the slope is on the right (wall 4), the flap is drawn right to left.
        const px = slopeTo, py = yB - ears[0];
        const tx = px + dir * dustSlope * Math.sin(15 * DEG), ty = py - dustSlope * Math.cos(15 * DEG);
        const cx = tx - dir * endR * Math.cos(15 * DEG);
        if (dir === 1) {
            const trace = new Trace({ x: from, y: yB }).to(px, py).to(tx, ty);
            if (endR > 0) trace.arc(cx, yD + endR, endR, 15, -90);
            return trace.to(straight, yD).to(straight, yc).segs;
        }
        const trace = new Trace({ x: straight, y: yc }).to(straight, yD).to(cx, yD);
        if (endR > 0) trace.arc(cx, yD + endR, endR, 270, 165);
        return trace.to(px, py).to(from, yB).segs;
    };
    const dust4 = () => dustFlap(x5, x4 + W / 2, x4 + inset, 1);
    const dust2 = () => dustFlap(x2 + chord, x2 + W / 2, x3 - inset, -1);

    /* A corner of the lock flaps' lower edge at (x, yL), the cut going right to left: rounded when it has a radius. */
    const downTo = (trace: Trace, x: number, r: number) => (r > 0 ? trace.to(x, yL + r).arc(x - r, yL + r, r, 0, -90) : trace.to(x, yL));
    const upFrom = (trace: Trace, x: number, r: number) => (r > 0 ? trace.to(x + r, yL).arc(x + r, yL + r, r, 270, 180) : trace.to(x, yL));
    /* Lock flap 1: ears to the lock's depth, a notch to the middle of the bottom between each two. */
    const lock1 = () => {
        const trace = new Trace({ x: x2 - inset, y: yc }).to(x2 - inset, yL);
        notches.forEach((_, i) => {
            const [a, b] = notches[notches.length - 1 - i];
            // The corner on an end ear takes the end radius, the others the lock's.
            upFrom(trace, x1 + b, i === 0 ? endR : lockR).to(x1 + b, yN).to(x1 + a, yN);
            downTo(trace, x1 + a, i === notches.length - 1 ? endR : lockR);
        });
        return trace.to(x1 + inset, yL).to(x1 + inset, yc).segs;
    };
    /* Lock flap 3: a tongue for each notch, shoulders straight to the ends of the crease. A lone tongue has the end radius. */
    const tongues = notches.map(([a, b]): [number, number] => [a + fit, b - fit]);
    const tongueR = notches.length === 1 ? endR : lockR;
    const lock3 = () => {
        const trace = new Trace({ x: x4 - chord, y: yB });
        for (const [a, b] of [...tongues].reverse()) {
            trace.to(x3 + b, yN);
            downTo(trace, x3 + b, tongueR);
            upFrom(trace, x3 + a, tongueR).to(x3 + a, yN);
        }
        return trace.to(x3 + chord, yB).segs;
    };

    /* The side glue flap, 15° at both ends (flatter on a low box). */
    const glueFlap = () => new Trace({ x: x1, y: yc + rr }).to(x1 - g, yc + rr + g * glueSlope).to(x1 - g, yT - glueStop - g * glueSlope).to(x1, yT - glueStop).segs;

    /* The relief circle at the foot of a wall crease, from the flap on its right to the one on its left. */
    const relief = (trace: Trace, x: number, from: number, to: number) => trace.arc(x, yc, rr, from, to);

    const outline = new Trace({ x: x1, y: yT }).add(roofTab())
        .to(x2, yR).to(x2 + reach, yNotch).to(x3 - reach, yNotch).to(x3, yR).to(x3, yC).add(tuck())
        .to(x4, yR).to(x4 + reach, yNotch).to(x5 - reach, yNotch).to(x5, yR).to(x5, yB).add(dust4());
    relief(outline, x4, 0, 180 - chordDeg).add(lock3());
    relief(outline, x3, chordDeg, 180).add(dust2());
    relief(outline, x2, chordDeg, 180).add(lock1());
    relief(outline, x1, 0, 90).add(glueFlap()).to(x1, yT);

    // The print: the same run without the glue flap and without the reliefs.
    const print = new Trace({ x: x1, y: yT }).add(roofTab())
        .to(x2, yR).to(x2 + reach, yNotch).to(x3 - reach, yNotch).to(x3, yR).to(x3, yC).add(tuck())
        .to(x4, yR).to(x4 + reach, yNotch).to(x5 - reach, yNotch).to(x5, yR).to(x5, yB);
    // Each flap follows the last without the relief between them: their print edges meet where they cross.
    for (const flap of [dust4(), lock3(), dust2(), lock1()]) {
        print.cur = flap[0].a;
        print.add(flap);
    }
    print.cur = { x: x1 + inset, y: yc + rr };
    print.to(x1, yc + rr).to(x1, yT);

    const cx1 = (x1 + x2) / 2, cx3 = (x3 + x4) / 2;
    const slot = (cx: number, y: number) => {
        const l = cx - slotW / 2, r = cx + slotW / 2, R = slotR;
        return new Trace({ x: l + R, y }).arc(l + R, y + R, R, 270, 180).to(l, y + slotH - R).arc(l + R, y + slotH - R, R, 180, 90)
            .to(r - R, y + slotH).arc(r - R, y + slotH - R, R, 90, 0).to(r, y + R).arc(r - R, y + R, R, 0, -90).to(l + R, y).segs;
    };
    // The tuck's slot lies on roof 1's slot when the tuck is down: mirrored in the tuck crease.
    const ySlot = yT + (rules.slotRise ?? notch);
    const slots = slotW > EPS ? [slot(cx1, ySlot), slot(cx3, ySlot), slot(cx3, 2 * yC - ySlot - slotH)] : [];

    const yThumb = yE - rules.thumbDrop, ySlit = yT + rules.slit;
    const half = thumbR + board.slitPlay, nick = board.slitNick;
    const thumb = new Trace({ x: cx3 - thumbR, y: yThumb }).arc(cx3, yThumb, thumbR, 180, 270).arc(cx3, yThumb, thumbR, 270, 360).segs;
    const slit = new Trace({ x: cx1 - half - nick, y: ySlit + nick }).to(cx1 - half, ySlit).to(cx1 + half, ySlit).to(cx1 + half + nick, ySlit + nick).segs;

    const height = yE, width = x5;
    const flip = (p: Pt): Pt => ({ x: p.x, y: height - p.y });
    const closed = (segs: Seg[]) => sample(segs).map(flip);
    const open = (segs: Seg[]) => [segs[0].a, ...sample(segs)].map(flip);
    const poly = (...points: [number, number][]) => points.map(([x, y]) => flip({ x, y }));
    const score = (xa: number, ya: number, xb: number, yb: number): [number, number, number, number] => [xa, height - ya, xb, height - yb];

    const scores = {
        glue: score(x1, yT - glueStop, x1, yc + rr),
        'wall-1-2': score(x2, yT, x2, yc + rr),
        'wall-2-3': score(x3, yT, x3, yc + rr),
        'wall-3-4': score(x4, yT, x4, yc + rr),
        'roof-1': score(x1, yT, x2, yT),
        'gusset-2': score(x2, yT, x3, yT),
        'roof-3': score(x3, yT, x4, yT),
        'gusset-4': score(x4, yT, x5, yT),
        'roof-tab': score(x1, yT, x1, yR),
        'roof-tab-diagonal': score(x1, yT, tabFold.x, tabFold.y),
        'roof-1-2': score(x2, yT, x2, yR),
        'roof-2-3': score(x3, yT, x3, yR),
        'roof-3-4': score(x4, yT, x4, yR),
        'gusset-2-left': score(x2, yT, x2 + reach, yNotch),
        'gusset-2-right': score(x3, yT, x3 - reach, yNotch),
        'gusset-4-left': score(x4, yT, x4 + reach, yNotch),
        'gusset-4-right': score(x5, yT, x5 - reach, yNotch),
        tuck: score(x3, yC, x4, yC),
        thumb: score(cx3 - thumbR, yThumb, cx3 + thumbR, yThumb),
        'bottom-1': score(x1 + chord, yB, x2 - chord, yB),
        'bottom-2': score(x2 + chord, yB, x3 - chord, yB),
        'bottom-3': score(x3 + chord, yB, x4 - chord, yB),
        'bottom-4': score(x4 + chord, yB, x5, yB),
    };

    const gusset = (xa: number, xb: number) => ({
        middle: poly([xa, yT], [xa + reach, yNotch], [xb - reach, yNotch], [xb, yT]),
        left: poly([xa, yT], [xa, yR], [xa + reach, yNotch]),
        right: poly([xb, yT], [xb - reach, yNotch], [xb, yR]),
    });
    const g2 = gusset(x2, x3), g4 = gusset(x4, x5);
    const faces = {
        'wall-1': poly([x1, yB], [x1, yT], [x2, yT], [x2, yB]),
        'wall-2': poly([x2, yB], [x2, yT], [x3, yT], [x3, yB]),
        'wall-3': poly([x3, yB], [x3, yT], [x4, yT], [x4, yB]),
        'wall-4': poly([x4, yB], [x4, yT], [x5, yT], [x5, yB]),
        glue: open(glueFlap()),
        'roof-1': poly([x1, yT], [x1, yR], [x2, yR], [x2, yT]),
        // The glue tab lies on gusset 4's outer wing, and its foot below the diagonal on the gusset itself.
        'roof-tab': poly([x1, yT], [tabFold.x, tabFold.y], [x1 - tab, yR - tab * fall], [x1, yR]),
        'roof-tab-foot': poly([x1, yT], [x1 - tab, yT + tab * glueSlope], [tabFold.x, tabFold.y]),
        'gusset-2': g2.middle, 'gusset-2-left': g2.left, 'gusset-2-right': g2.right,
        'roof-3': poly([x3, yT], [x3, yC], [x4, yC], [x4, yT]),
        tuck: open(tuck()),
        thumb: open(thumb),
        'gusset-4': g4.middle, 'gusset-4-left': g4.left, 'gusset-4-right': g4.right,
        'bottom-1': [...poly([x2 - inset, yB]), ...closed(lock1().slice(0, -1)), ...poly([x1 + inset, yB])],
        'bottom-2': [...poly([x3 - inset, yB]), ...closed(dust2())],
        'bottom-3': open(lock3()),
        'bottom-4': [...poly([x5, yB]), ...closed(dust4().slice(0, -1)), ...poly([x4 + inset, yB])],
    };

    const printEdge = (b: number) => grow(print.segs, b).map(flip);
    return {
        width, height, bleedMm: board.bleedMm, rules,
        cut: [closed(outline.segs), ...slots.map(closed)],
        openCut: [open(slit), open(thumb)],
        scores, faces,
        bleed: printEdge(board.bleedMm), printEdge,
        x: [x1, x2, x3, x4, x5],
        y: { tuckTop: 0, tuckCrease: height - yC, roofTop: height - yR, roofCrease: height - yT, bottomCrease: height - yB },
    };
}
