import type { Pt } from '@/types/design';
import { type RunPiece, printEdge } from '../printEdge';
import { lidFit } from './flipTopFolioDrawing';

/**
 * Pacdora 150440 (flip top box with its own fixing insert) as a drawing for any size and board. One sheet, the same left
 * and right but for the little round under the back wall:
 *
 *                              [ear][ lid front flap ][ear]
 *                                   [      lid       ]
 *                [liner flap][corner][   back wall    ][corner][liner flap]
 *   [ rest ][ drop ][ shelf ][ side ][      base      ][ side ][ shelf ][ drop ][ rest ]
 *                [liner flap][corner][   front wall   ][corner][liner flap]
 *
 * The base is `L` by `W`, the walls `H` high. Each end carries a liner: the side wall stands up, the shelf goes level into the
 * box over it, the drop goes back down to the base and the rest lies on the base as far as its middle. A tongue cut in the
 * middle of the shelf drops earlier than its two edges, which leaves the hollow that holds the goods.
 *
 * Coordinates are the editor's: millimetres, y down, the cut's own corner at (0, 0).
 */

/** What a board changes in the drawing (333 x 101 x 41 mm on 33 thicknesses from 0.8 to 4 mm and every stock, 30 December 2026). */
export type FlipTopFixedBoard = {
    /** Caliper the sheet is cut at: its own height and every step from one size to the next go by it. */
    t: number;
    /** The caliper to the nearest 0.05 mm, which every offset is drawn with (0.89 as 0.9, 1.24 as 1.25). */
    offset: number;
    /** The caliper to the half millimetre: what the walls and the liner lose of the height. */
    end: number;
    /** NX: the back corner flaps end, and the front ones start, this far from the base. */
    gap: number;
    /** R: the round at the closed end of that gap. */
    gapRadius: number;
    /** R1: the round under an ear. */
    earFoot: number;
    /** The slanted ends of the lid's front flap. */
    chamfer: number;
    /** The front wall's side creases stand this far inside the base's corners. */
    frontInset: number;
    /** The liner is this much narrower than the base on each side. */
    slant: number;
    /** The liner and SD1 as Pacdora starts them. */
    liner: number;
    edge: number;
    bleedMm: number;
};

/** The box's own sizes, as Pacdora's Details tab names them. */
export type FlipTopFixedRules = {
    L: number; W: number; H: number;
    /** Liner: from the side wall to the tongue's first crease. */
    liner: number;
    /** SD1: width of the shelf's edges beside the tongue. */
    edge: number;
    /** L2: from the side wall to the drop of those edges. */
    shelf: number;
    /** L3: from the side wall to the end of the liner's flaps. */
    linerFlap: number;
    /** R1: the round under an ear. */
    earFoot: number;
    /** "Corner flaps", NX and R. */
    cornerFlap: number;
    gap: number;
    gapRadius: number;
    /** "Front flap side flaps" and TRR: length of an ear and the round at its foot. */
    ear: number;
    earRadius: number;
};

const EPS = 1e-9;
/** To the nearest half millimetre, a quarter going up. */
const half = (v: number) => Math.floor(v * 2 + 0.5 + EPS) / 2;
const whole = (v: number) => Math.floor(v + 0.5 + EPS);

/** `t` is what the sheet is cut at; `own` the board's own thickness where the size holds the cut thinner: its fit stays its own. */
export function flipTopFixedBoard(t: number, own = t): FlipTopFixedBoard {
    const thick = t > 2 + EPS, fit = lidFit(own), end = half(t), offset = Math.floor(t * 20 + 0.5 + EPS) / 20;
    const gap = thick ? Math.max(3, fit) : t > 0.5 + EPS ? 3 : 2;
    return {
        t, offset, end, gap,
        gapRadius: Math.min(offset, gap / 2),
        earFoot: own > 2 + EPS ? fit / 2 : t >= 1.5 - EPS ? 1 : Math.min(offset, 0.75),
        chamfer: t >= 2 - EPS ? t : half(1.5 * t),
        frontInset: half(2 * t),
        slant: thick ? end + fit / 2 : 2 * offset,
        liner: t >= 2 - EPS ? 20 : t > 0.8 + EPS ? 15 : 10,
        edge: t >= 1 - EPS ? 15 : 10,
        bleedMm: 5,
    };
}

/** How high an ear is, from its foot to its top. */
export const flipTopFixedEarHeight = (H: number, board: Pick<FlipTopFixedBoard, 'chamfer'>, earFoot: number) => H - earFoot - board.chamfer;

/** Pacdora's own sizing of every part, in Manufacture millimetres. */
export function flipTopFixedRules(L: number, W: number, H: number, board: FlipTopFixedBoard): FlipTopFixedRules {
    const { offset, slant, liner, edge, earFoot, gap, gapRadius } = board;
    // The tongue drops half way between the side wall and the middle of the box, in whole millimetres but never past it.
    const middle = (L / 2 - liner) / 2, shelf = Math.min(whole(middle), middle);
    const ear = Math.min(whole(0.6 * W), Math.floor(0.9 * flipTopFixedEarHeight(H, board, earFoot) + EPS));
    return {
        L, W, H, liner, edge, shelf,
        linerFlap: Math.min(Math.max(10, whole((2 / 3) * shelf)), shelf - slant - board.t),
        earFoot,
        cornerFlap: Math.min(whole(0.4 * W), Math.floor(H - 3 + offset + EPS)),
        gap, gapRadius,
        ear, earRadius: Math.ceil(ear / 4 - EPS),
    };
}

type Line = { a: Pt; b: Pt };
const DEG = Math.PI / 180;

/** A run of cuts, each starting where the last ended. */
class Trace {
    readonly run: RunPiece[] = [];
    constructor(private cur: Pt) {}
    to(x: number, y: number) {
        const b = { x, y };
        if (Math.hypot(b.x - this.cur.x, b.y - this.cur.y) > 1e-9) this.run.push({ a: this.cur, b });
        this.cur = b;
        return this;
    }
    /** A round to (x, y) about (cx, cy), the short way, anticlockwise on screen unless `clockwise`. */
    round(cx: number, cy: number, rx: number, ry: number, x: number, y: number, clockwise = false) {
        if (rx < 1e-9 || ry < 1e-9) return this.to(cx, cy).to(x, y);
        const b = { x, y }, deg = (p: Pt) => Math.atan2((p.y - cy) / ry, (p.x - cx) / rx) / DEG;
        const from = deg(this.cur);
        let turn = deg(b) - from;
        while (clockwise && turn < -1e-9) turn += 360;
        while (!clockwise && turn > 1e-9) turn -= 360;
        if (Math.abs(turn) > 1e-9) this.run.push({ a: this.cur, b, c: { x: cx, y: cy }, rx, ry, from, to: from + turn });
        this.cur = b;
        return this;
    }
    /** An anticlockwise round of radius `r` through the current point and (x, y), whose middle is where the two put it. */
    through(r: number, x: number, y: number) {
        const { x: ax, y: ay } = this.cur, [dx, dy] = [x - ax, y - ay], chord = Math.hypot(dx, dy);
        if (r < 1e-9 || chord < 1e-9) return this.to(x, y);
        const away = Math.sqrt(Math.max(0, r * r - (chord * chord) / 4)) / chord;
        return this.round((ax + x) / 2 + dy * away, (ay + y) / 2 - dx * away, r, r, x, y);
    }
}

/** Points along a run, rounds within 0.0005 mm of their chords. The last point is left out. */
function sample(run: RunPiece[]): Pt[] {
    return run.flatMap((s) => {
        if (!s.c) return [s.a];
        const turn = s.to! - s.from!, r = Math.max(s.rx!, s.ry!) ** 2 / Math.min(s.rx!, s.ry!);
        const n = Math.max(6, Math.ceil(Math.abs(turn * DEG) / Math.sqrt((8 * 0.0005) / r)));
        return Array.from({ length: n }, (_, i) => {
            const at = (s.from! + (turn * i) / n) * DEG;
            return i ? { x: s.c!.x + s.rx! * Math.cos(at), y: s.c!.y + s.ry! * Math.sin(at) } : s.a;
        });
    });
}

/**
 * Where the straight end of a gap meets its round: the point the line from (0, 0) touches, for a round of `r` whose middle is
 * `dx` across and `dy` along. The gaps under the front wall end just there.
 */
function touch(dx: number, dy: number, r: number, side: 1 | -1): Pt {
    const far = Math.hypot(dx, dy);
    if (far <= r + EPS) return { x: 0, y: 0 };
    const along = Math.sqrt(far * far - r * r), a = Math.atan2(dy, dx) + side * Math.asin(Math.min(1, r / far));
    return { x: along * Math.cos(a), y: along * Math.sin(a) };
}

export type FlipTopFixedSide = 'left' | 'right';
export type FlipTopFixedDrawing = {
    width: number;
    height: number;
    rules: FlipTopFixedRules;
    board: FlipTopFixedBoard;
    /** The outline, closed. */
    cut: Pt[];
    /** The two cuts beside each tongue. */
    slits: Line[];
    creases: Line[];
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    printEdge: (bleed: number) => Pt[][];
    /** The upright lines of the left half: the drop's far crease at the edges, its near one, the same two of the tongue, side wall, base. */
    x: { restEdge: number; shelfEdge: number; restTongue: number; tongue: number; wall: number; base: number };
    /** The levels, top to bottom. */
    y: { lidFront: number; back: number; base: number; front: number; linerTop: number; linerFoot: number };
};

export function flipTopFixedDrawing(rules: FlipTopFixedRules, board: FlipTopFixedBoard): FlipTopFixedDrawing {
    const { L, W, H, liner, edge, shelf, linerFlap, earFoot, cornerFlap, gap, gapRadius: r, ear, earRadius } = rules;
    const { offset: t, end, chamfer, frontInset, slant } = board;
    const drop = H - 2 * end, wallHigh = H - end;

    // Across: the end of the sheet lies on the middle of the base when it is folded in.
    const xWall = L / 2 + drop, xL = xWall + wallHigh, xR = xL + L, width = 2 * xL + L;
    const flip = (x: number) => width - x;
    // Down: lid front flap | lid | back wall | base | front wall.
    const yBack = H + W + board.t, y0 = yBack + H, y1 = y0 + W, height = y1 + drop;
    const lt = y0 + slant, lf = y1 - slant;
    const xShelf = xWall - shelf, xRest = xShelf - drop, xTongue = xWall - liner, xRestTongue = xTongue - drop;
    const xFlapEnd = xWall - linerFlap, xFlapStart = xWall - slant;
    const backFlap = xL + t - cornerFlap, frontCrease = xL + frontInset, frontFlap = frontCrease - cornerFlap;
    // The rounds at the closed ends of the gaps: in the crease of the back wall's flap, and in that of the front wall's.
    const cBack = t - r, cFront = frontInset - r;
    // A round of half the board or less stands clear of the gap's corner: Pacdora then ends the gap at the other touching point, mirrored about the
    // round's middle (its lines at R 1.5 on 3 and 4 mm, NX 3 and 6, and at R 0.5 on 3 mm board).
    const backX = cBack >= r - EPS ? 2 * cBack - touch(cBack, gap - r, r, 1).x : touch(cBack, gap - r, r, -1).x;
    const backEnd = { x: xL + backX, y: y0 - gap + (gap - 1.5 * r) };
    const frontEnd = touch(cFront, -(gap - r), r, 1);

    const right = new Trace({ x: width / 2, y: 0 }).to(flip(xL + t + chamfer), 0).to(flip(xL + t), chamfer)
        .round(flip(xL + t), H - earFoot - earRadius, ear, H - earFoot - earRadius - chamfer, flip(xL + t - ear), H - earFoot - earRadius, true)
        .round(flip(xL + t - ear + earRadius), H - earFoot - earRadius, earRadius, earRadius, flip(xL + t - ear + earRadius), H - earFoot, true)
        .to(flip(xL + t - earFoot), H - earFoot)
        .round(flip(xL + t - earFoot), H, earFoot, earFoot, flip(xL + t), H)
        .to(xR, H + t).to(xR, yBack - t).to(flip(xL + t), yBack).to(xR, yBack + t).to(flip(backFlap), yBack + t).to(flip(backFlap), y0 - gap).to(xR, y0 - gap)
        .to(flip(backEnd.x), backEnd.y).to(flip(xL + t), y0 - r).round(flip(xL + cBack), y0 - r, r, r, flip(xL + cBack), y0);
    const side = (trace: Trace) => trace
        .to(flip(xWall), y0).to(flip(xFlapStart), lt).to(flip(xFlapStart), lt - drop).to(flip(xFlapEnd), lt - drop).to(flip(xFlapEnd), lt)
        .to(width, lt).to(width, lf).to(flip(xFlapEnd), lf).to(flip(xFlapEnd), lf + drop).to(flip(xFlapStart), lf + drop).to(flip(xFlapStart), lf).to(flip(xWall), y1)
        .to(flip(xL + cFront), y1).round(flip(xL + cFront), y1 + r, r, r, flip(frontCrease), y1 + r)
        .round(flip(xL + cFront), y1 + r, r, r, flip(xL + frontEnd.x), y1 + gap + frontEnd.y)
        .to(xR, y1 + gap).to(flip(frontFlap), y1 + gap).to(flip(frontFlap), height);
    side(right).to(width / 2, height);
    const back = (run: RunPiece[]): RunPiece[] => [...run].reverse().map((s) => ({ ...s, a: s.b, b: s.a, from: s.to, to: s.from }));
    const mirrored = (run: RunPiece[]): RunPiece[] => run.map((s) => {
        const p = (q: Pt) => ({ x: flip(q.x), y: q.y });
        return s.c ? { ...s, a: p(s.a), b: p(s.b), c: p(s.c), from: 180 - s.from!, to: 180 - s.to! } : { a: p(s.a), b: p(s.b) };
    });
    // On the left the gap under the back wall ends in a second round where the right side has a straight cut.
    const left = back(mirrored(right.run)), at = left.findIndex((s) => Math.abs(s.a.x - (xL + t)) < 1e-6 && Math.abs(s.a.y - (y0 - r)) < 1e-6);
    if (at >= 0 && !left[at].c) left.splice(at, 1, ...new Trace(left[at].a).through(r, left[at].b.x, left[at].b.y).run);
    const outline = [...right.run, ...left];

    const line = (xa: number, ya: number, xb: number, yb: number): Line => ({ a: { x: xa, y: ya }, b: { x: xb, y: yb } });
    const both = (xa: number, ya: number, xb: number, yb: number) => [line(xa, ya, xb, yb), line(flip(xa), ya, flip(xb), yb)];
    const inner = [lt + edge, lf - edge];
    const slits = inner.flatMap((y) => both(xRest, y, xTongue, y));
    const creases = [
        line(xL + cBack, y0, flip(xL + cBack), y0), line(xL + t, yBack, flip(xL + t), yBack), line(xL + cFront, y1, flip(xL + cFront), y1), line(xL + t, H, flip(xL + t), H),
        ...both(xL + t, yBack, xL + t, y0 - r), ...both(xL, y0, xL, y1), ...both(xWall, y0, xWall, y1),
        ...both(xTongue, inner[0], xTongue, inner[1]), ...both(xRestTongue, inner[0], xRestTongue, inner[1]),
        ...[xShelf, xRest].flatMap((x) => [...both(x, lt, x, inner[0]), ...both(x, inner[1], x, lf)]),
        ...both(xFlapEnd, lt, xFlapStart, lt), ...both(xFlapEnd, lf, xFlapStart, lf),
        ...both(xL + t, chamfer, xL + t, H), ...both(frontCrease, y1 + r, frontCrease, height),
    ];

    const faces: Record<string, Pt[]> = {};
    const add = (id: string, points: [number, number][], fx = false) => { faces[id] = points.map(([x, y]) => ({ x: fx ? flip(x) : x, y })); };
    add('base', [[xL, y0], [xR, y0], [xR, y1], [xL, y1]]);
    add('back', [[xL + t, yBack], [flip(xL + t), yBack], [flip(xL + t), y0 - r], [flip(xL + cBack), y0], [xL + cBack, y0], [xL + t, y0 - r]]);
    add('front', [[xL + cFront, y1], [flip(xL + cFront), y1], [flip(frontCrease), y1 + r], [flip(frontCrease), height], [frontCrease, height], [frontCrease, y1 + r]]);
    add('lid', [[xL + t, H], [flip(xL + t), H], [xR, H + t], [xR, yBack - t], [flip(xL + t), yBack], [xL + t, yBack], [xL, yBack - t], [xL, H + t]]);
    add('lid-front', [[xL + t + chamfer, 0], [flip(xL + t + chamfer), 0], [flip(xL + t), chamfer], [flip(xL + t), H], [xL + t, H], [xL + t, chamfer]]);
    const earRun = sample(new Trace({ x: flip(xL + t), y: chamfer })
        .round(flip(xL + t), H - earFoot - earRadius, ear, H - earFoot - earRadius - chamfer, flip(xL + t - ear), H - earFoot - earRadius, true)
        .round(flip(xL + t - ear + earRadius), H - earFoot - earRadius, earRadius, earRadius, flip(xL + t - ear + earRadius), H - earFoot, true)
        .to(flip(xL + t - earFoot), H - earFoot).to(flip(xL + t), H).to(flip(xL + t), chamfer).run);
    for (const [name, fx] of [['left', false], ['right', true]] as const) {
        faces[`ear-${name}`] = fx ? earRun : earRun.map((p) => ({ x: flip(p.x), y: p.y }));
        add(`back-flap-${name}`, [[xL + t, yBack], [xL + t, y0 - r], [backEnd.x, backEnd.y], [xL, y0 - gap], [backFlap, y0 - gap], [backFlap, yBack + t], [xL, yBack + t]], fx);
        add(`front-flap-${name}`, [[frontCrease, y1 + r], [frontCrease, height], [frontFlap, height], [frontFlap, y1 + gap], [xL, y1 + gap], [xL + frontEnd.x, y1 + gap + frontEnd.y]], fx);
        add(`wall-${name}`, [[xL, y0], [xL, y1], [xWall, y1], [xWall, y0]], fx);
        add(`shelf-${name}`, [[xWall, y0], [xWall, y1], [xFlapStart, lf], [xShelf, lf], [xShelf, inner[1]], [xTongue, inner[1]], [xTongue, inner[0]], [xShelf, inner[0]], [xShelf, lt], [xFlapStart, lt]], fx);
        add(`tongue-${name}`, [[xTongue, inner[0]], [xTongue, inner[1]], [xRestTongue, inner[1]], [xRestTongue, inner[0]]], fx);
        add(`drop-${name}-1`, [[xShelf, lt], [xShelf, inner[0]], [xRest, inner[0]], [xRest, lt]], fx);
        add(`drop-${name}-2`, [[xShelf, lf], [xShelf, inner[1]], [xRest, inner[1]], [xRest, lf]], fx);
        add(`rest-${name}`, [[xRestTongue, inner[0]], [xRestTongue, inner[1]], [xRest, inner[1]], [xRest, lf], [0, lf], [0, lt], [xRest, lt], [xRest, inner[0]]], fx);
        add(`liner-flap-${name}-1`, [[xFlapEnd, lt], [xFlapStart, lt], [xFlapStart, lt - drop], [xFlapEnd, lt - drop]], fx);
        add(`liner-flap-${name}-2`, [[xFlapEnd, lf], [xFlapStart, lf], [xFlapStart, lf + drop], [xFlapEnd, lf + drop]], fx);
    }
    return {
        width, height, rules, board, cut: sample(outline), slits, creases, faces,
        printEdge: (bleed) => printEdge(outline, bleed, true),
        x: { restEdge: xRest, shelfEdge: xShelf, restTongue: xRestTongue, tongue: xTongue, wall: xWall, base: xL },
        y: { lidFront: H, back: yBack, base: y0, front: y1, linerTop: lt, linerFoot: lf },
    };
}
