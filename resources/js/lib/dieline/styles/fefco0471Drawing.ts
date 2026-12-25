import type { Pt } from '@/types/design';
import { union } from '../geometry';

/**
 * Pacdora 156000 (FEFCO 0471, flip top polygonal mailer) as a drawing for any size and board. One sheet, the same
 * left and right:
 *
 *                 [ear][  lid front flap  ][ear]
 *      [inner wall]    [       lid        ]    [inner wall]       an inner wall is cut free of the lid beside it
 *      [   rim    ]    [                  ]    [   rim    ]       (flute only: paperboard has no rim)
 *      [side wall ][       back wall       ][ side wall ]
 *      [floor flap]    [       base       ]    [floor flap]       a floor flap is cut free of the base beside it
 *          [front flap][    front wall    ][front flap]
 *
 * The base is `L` by `W`. The back wall stands `H` high between the base and the lid; a side wall hangs on each end
 * of it, folds forward along the base and is doubled: its floor flap lies on the base, its inner wall rolls over the
 * front wall's side flap and drops its tab into the slot cut on the floor flap's crease. The lid is one board deeper
 * than the base; its front flap comes down outside the front wall, its two ears go in between the side walls and
 * the front wall's side flaps.
 *
 * Every part is a rule in the Manufacture length, width and height and the board, read off Pacdora's own DXF
 * exports and editor drawings (docs/pacdora-reverse-engineering/fefco-0471-156000.md).
 *
 * Coordinates are the editor's: millimetres, y down, the cut's own corner at (0, 0). Angles of arcs are measured
 * in the same frame, so they grow clockwise on screen: 0° points right, 90° down, 270° up.
 */

/** What a board changes in the drawing. */
export type Fefco0471Board = {
    /** Caliper. */
    t: number;
    /** Corrugated board: the side walls roll over a rim between two creases, and the slots are cut out whole. */
    flute: boolean;
    /** The room the board takes in the box (Info panel): half of it is in "Fold offset 2" and in the side walls' length. */
    fit: number;
    /** The width of a slot, of the rim of a doubled wall and of the slanted corner at the end of the wall's top crease. */
    slot: number;
    /** How far a locking tab stands out of its inner wall. */
    tabHigh: number;
    /** The ends of a tab lean in this much. */
    slant: number;
    bleedMm: number;
};

/** Pacdora's Details values for this box, unrounded, in millimetres. */
export type Fefco0471Rules = {
    /** "Folding bottom panel": how far a floor flap reaches over the base. */
    bottomFlap: number;
    /** OF3: the front wall's side creases stand this far inside the base's corners. */
    frontInset: number;
    /** "Lid side flaps": the length of a side flap of the front wall. */
    sideFlap: number;
    /** TRH: how far an ear of the lid's front flap reaches from its crease. */
    ear: number;
    /** TRR: the radius of the ear's corner at the lid. */
    earRadius: number;
    /** "Locking tab width": a tab at its foot, and its slot. */
    tab: number;
    /** "Fold offset": the back wall's upright creases stand this far inside the base's corners. */
    foldOffset: number;
    /** "Second layer height offset": the side walls' level creases stand this far inside the back wall's. */
    secondOffset: number;
    /** "Fold offset 2": the lid's front flap ends this far above its crease, the front wall's side flaps start this far past theirs. */
    lidOffset: number;
};

const DEG = Math.PI / 180;
const EPS = 1e-9;
/** To the nearest half millimetre, a quarter going up. */
const half = (v: number) => Math.floor(v * 2 + 0.5 + EPS) / 2;
const quarter = (v: number) => Math.floor(v * 4 + 0.5 + EPS) / 4;
const tenth = (v: number) => Math.floor(v * 10 + 0.5 + EPS) / 10;
const whole = (v: number) => Math.floor(v + 0.5 + EPS);

/**
 * The allowances a board draws with, read at 165 x 102 x 83.5 mm on Pacdora's 20 stocks (0.2 to 0.55 mm
 * paperboard; 1, 1.2, 1.5, 3 and 4 mm flute). Each is exact on every one of them; between those thicknesses it is
 * the same rule, not a reading. `stock` is our name of the material: without one, board above 0.8 mm is drawn as
 * flute.
 *
 * - FIT: 1.2 t to the millimetre on flute (1, 1, 2, 4, 5 at 1, 1.2, 1.5, 3, 4 mm), to 0.1 mm on paperboard
 *   (0.2 ... 0.7 at 0.2 ... 0.55 mm). Fixed by "Fold offset 2" = t + FIT / 2 and by the Info panel on all 20.
 * - SLOT: 2.5 t to the half millimetre, on flute plus t / 2 to the half millimetre (3, 3.5, 5, 9, 12; paperboard
 *   0.5 up to 0.27 mm, 1 from 0.32 to 0.46 mm, 1.5 at 0.5 and 0.55 mm).
 * - TAB_HIGH: t to the half millimetre plus 1.5 on flute (2.5, 2.5, 3, 4.5, 5.5), plus 1 on paperboard (1 at
 *   0.2 mm, 1.5 from 0.26 mm).
 * - E-flute at its own other thicknesses (600 x 400 x 84 at 1.3, 1.7, 1.9 and 2 mm, 2000 x 2000 x 2000 at 1.1 and 2;
 *   25 December 2026): the fit is 1 up to 1.4 mm and 2 from 1.5, and the slot stays E's 5 from 1.6 to 2 mm, as on
 *   Pacdora 156260, which was read at every tenth. Between 2 and 3 mm nothing was read.
 * - SLANT: t to the quarter millimetre (1, 1.25, 1.5, 3, 4; paperboard 0.25 up to 0.35 mm, 0.5 from 0.42 mm).
 */
export function fefco0471Board(t: number, stock?: string): Fefco0471Board {
    const flute = stock ? stock.startsWith('corrugated-') : t > 0.8;
    return {
        t, flute,
        fit: flute ? (t < 1.5 - EPS ? 1 : whole(1.2 * t)) : tenth(1.2 * t),
        slot: flute && t > 1.5 + EPS && t <= 2 + EPS ? 5 : half(2.5 * t) + (flute ? half(t / 2) : 0),
        tabHigh: half(t) + (flute ? 1.5 : 1),
        slant: quarter(t),
        bleedMm: 5,
    };
}

/** The part of a millimetre the flaps are sized by: a third of the length or width, to the whole millimetre. */
const THIRD = (v: number) => Math.round(v / 3);
/**
 * An ear is nine tenths of the height, down to the whole millimetre, less two boards (less 1 mm on board thinner than
 * half a millimetre), then to the nearest millimetre: 69, 71, 72, 72, 73 at heights of 81, 83, 83.5, 84, 85 on E-flute
 * (read 2026-12-24; rounding nine tenths of the height less the boards gives 70, 72, 72, 73, 74), and 73 at 83.5 on
 * F-flute, 1.2 mm (75 - 2.4), where taking the whole millimetre last would give 72.
 *
 * On flute it is nine tenths of the height less the board and the fit, to the nearest millimetre, and never less
 * more than two boards and a half millimetre: every reading above (E-flute loses 3.5), and on E-flute at its other
 * thicknesses (25 December 2026) 73 at 1.3 mm, 72 at 1.7, 1.9 and 2 mm (H 84), 1798 at 1.1 mm and 1796 at 2 mm
 * (H 2000); 73 on N- and F-flute, 69 on B (loses 6.5) and 67 on C (8.5) at H 83.5. One rule that fits them all, not
 * a reading of Pacdora's own.
 */
const EAR = (H: number, board: Pick<Fefco0471Board, 't' | 'flute' | 'fit'>) => board.flute
    ? Math.floor(0.9 * H - Math.min(board.t + board.fit, 2 * board.t + 0.5) + 0.5 + EPS)
    : Math.round(Math.floor(0.9 * H + EPS) - Math.max(2 * board.t, 1));
/** Its corner at the lid: a quarter of its length, up to the whole millimetre. */
const EAR_RADIUS = (ear: number) => Math.ceil(ear / 4 - EPS);

/**
 * A bottom flap is never deeper than the width less a board: on a long, narrow box it stops two boards short of the
 * base's front crease instead of growing with the length. Read on E-flute, 1.5 mm (range sweep, 24 December 2026): its
 * edge is 147 long, from 271.5 to 418.5, at 500 x 150 x 60, with the front crease at 421.5; the cut's summed length
 * agrees at 330 and 429 long, 102 wide (a third of the length is 110 and 143), at 297 x 92 and at 177 x 46. At 264 and
 * 297 long, 102 wide, the third (88, 99) still holds. Read on 1.5 mm only: that the allowance is the board, as the side
 * flap's is, is not checked on another board.
 */
const bottomFlapMax = (W: number, t: number) => W - t;

/**
 * Pacdora's own sizing of every part, in Manufacture millimetres.
 *
 * - bottomFlap = round(L / 3), W - t at most: 47, 55, 67 at L 140, 165, 200 (five DXFs), 55 on all 20 stocks. ceil(L / 3) fits too.
 * - tab = round(W / 3): 30, 34, 43 at W 90, 102, 130, 34 on all 20 stocks. floor(W / 3) fits too.
 * - ear = round(0.9 H - max(2 t, 1)): 51, 72, 87 at H 60, 83.5, 100 on 1.5 mm; 73, 73, 72, 69, 67 at 1, 1.2, 1.5,
 *   3, 4 mm; 74 on every paperboard from 0.2 to 0.55 mm. Other rules fit these readings too (see the doc).
 * - earRadius = ceil(ear / 4): 13, 18, 22; 19, 19, 18, 18, 17; 19.
 * - frontInset 2.5 t, foldOffset t / 2, secondOffset t, lidOffset t + FIT / 2, sideFlap W - t: all 20 stocks.
 */
export function fefco0471Rules(L: number, W: number, H: number, board: Fefco0471Board): Fefco0471Rules {
    const { t, fit } = board;
    const ear = Math.max(1, EAR(H, board));
    return {
        bottomFlap: Math.min(THIRD(L), bottomFlapMax(W, t)),
        frontInset: 2.5 * t,
        sideFlap: W - t,
        ear,
        earRadius: Math.max(0, Math.min(EAR_RADIUS(ear), ear, H - 2 * t - fit / 2 - 0.5)),
        tab: THIRD(W),
        foldOffset: t / 2,
        secondOffset: t,
        lidOffset: t + fit / 2,
    };
}

/** A straight cut, or a quarter of an ellipse about `c` from one angle to another (degrees, a right angle apart). */
export type Seg = { a: Pt; b: Pt; c?: Pt; rx?: number; ry?: number; from?: number; to?: number };

const at = (c: Pt, rx: number, ry: number, deg: number): Pt => ({ x: c.x + rx * Math.cos(deg * DEG), y: c.y + ry * Math.sin(deg * DEG) });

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
    /** A quarter round that starts at the current point. Without a radius it is the corner itself. */
    arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number) {
        const c = { x: cx, y: cy };
        const b = at(c, rx, ry, to);
        if (rx < 1e-9 || ry < 1e-9) return this.to(b.x, b.y);
        this.segs.push({ a: this.cur, b, c, rx, ry, from, to });
        this.cur = b;
        return this;
    }
}

/** Points along a run, rounds within 0.0005 mm of their chords. The first point is left out. */
function sample(segs: Seg[]): Pt[] {
    const out: Pt[] = [];
    for (const s of segs) {
        if (s.c) {
            const sweep = (s.to! - s.from!) * DEG;
            // The flattest radius of curvature of an ellipse: the long axis squared over the short one.
            const r = Math.max(s.rx!, s.ry!) ** 2 / Math.min(s.rx!, s.ry!);
            const n = Math.max(8, Math.ceil(Math.abs(sweep) / Math.sqrt((8 * 0.0005) / r)));
            for (let i = 1; i < n; i++) out.push(at(s.c, s.rx!, s.ry!, s.from! + ((s.to! - s.from!) * i) / n));
        }
        out.push(s.b);
    }
    return out;
}

/** A run the other way round. */
const back = (segs: Seg[]): Seg[] => [...segs].reverse().map((s) => (s.c ? { ...s, a: s.b, b: s.a, from: s.to, to: s.from } : { a: s.b, b: s.a }));

/* ------------------------------------------------------------------------------------------------------------------
 * The print edge. Pacdora draws it as the cut's outline moved out by the bleed, the way a path stroker does it
 * (its numbers are single precision and its rounds come out as quadratic curves): a line moves along its normal,
 * an outside corner is mitred up to a limit of 4 and cut off square past it, lines that cross are cut where they
 * cross, and a quarter round becomes a few quadratic curves, cut in halves of its own parameter until the middle
 * of each is within a quarter of a millimetre of the true curve. Read off the print edge of the five DXFs and the
 * 20 editor drawings: an ear's quarter ellipse is three curves (cut at a half and at three quarters), its corner
 * round is two.
 * ---------------------------------------------------------------------------------------------------------------- */

/** How near (mm) the middle of a quadratic curve must be to the edge it stands for. */
const CURVE_TOLERANCE = 0.25;
const MITRE_LIMIT = 4;

/** A quarter round at parameter `u` of its rational form (0 to 1, weight √½): the point and the unit direction of travel. */
function quarterAt(s: Seg, u: number): { p: Pt; d: Pt } {
    const w = Math.SQRT1_2;
    const den = (1 - u) * (1 - u) + 2 * w * u * (1 - u) + u * u;
    const [cos, sin] = [((1 - u) * (1 - u) + 2 * w * u * (1 - u)) / den, (2 * w * u * (1 - u) + u * u) / den];
    const [a, b] = [at({ x: 0, y: 0 }, s.rx!, s.ry!, s.from!), at({ x: 0, y: 0 }, s.rx!, s.ry!, s.to!)];
    const d = { x: -a.x * sin + b.x * cos, y: -a.y * sin + b.y * cos };
    const len = Math.hypot(d.x, d.y);
    return { p: { x: s.c!.x + a.x * cos + b.x * sin, y: s.c!.y + a.y * cos + b.y * sin }, d: { x: d.x / len, y: d.y / len } };
}

type Quad = [Pt, Pt, Pt];
const quadAt = ([p0, p1, p2]: Quad, u: number): Pt => ({ x: (1 - u) * (1 - u) * p0.x + 2 * u * (1 - u) * p1.x + u * u * p2.x, y: (1 - u) * (1 - u) * p0.y + 2 * u * (1 - u) * p1.y + u * u * p2.y });
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;

/** A quarter round moved out by `b`, as the stroker's quadratic curves. The run goes anticlockwise on screen (y down). */
function movedRound(s: Seg, b: number): Quad[] {
    const ray = (u: number) => {
        const { p, d } = quarterAt(s, u);
        return { p, d, on: { x: p.x - d.y * b, y: p.y + d.x * b } };
    };
    const out: Quad[] = [];
    const build = (u0: number, u1: number, depth: number) => {
        const [start, end] = [ray(u0), ray(u1)];
        const split = () => {
            const mid = (u0 + u1) / 2;
            build(u0, mid, depth + 1);
            build(mid, u1, depth + 1);
        };
        // The curve's middle point: where the tangents at its two ends cross.
        const denom = cross(start.d, end.d);
        const ab = { x: start.on.x - end.on.x, y: start.on.y - end.on.y };
        const [numerA, numerB] = [cross(end.d, ab), cross(start.d, ab)];
        if (Math.abs(denom) < 1e-12 || depth > 12) return void out.push([start.on, { x: (start.on.x + end.on.x) / 2, y: (start.on.y + end.on.y) / 2 }, end.on]);
        if (numerA >= 0 === numerB >= 0) return split();
        const k = numerA / denom;
        const quad: Quad = [start.on, { x: start.on.x + start.d.x * k, y: start.on.y + start.d.y * k }, end.on];
        // Sharper than a right angle at its middle point: cut again.
        const [v0, v2] = [{ x: quad[1].x - quad[0].x, y: quad[1].y - quad[0].y }, { x: quad[1].x - quad[2].x, y: quad[1].y - quad[2].y }];
        const sharp = v0.x * v2.x + v0.y * v2.y > 1e-9;
        const mid = ray((u0 + u1) / 2);
        const near = (p: Pt, q: Pt, limit: number) => Math.hypot(p.x - q.x, p.y - q.y) <= limit;
        if (near(mid.on, quadAt(quad, 0.5), CURVE_TOLERANCE)) return sharp ? split() : void out.push(quad);
        const [xs, ys] = [quad.map((p) => p.x), quad.map((p) => p.y)];
        if (mid.on.x + CURVE_TOLERANCE < Math.min(...xs) || mid.on.x - CURVE_TOLERANCE > Math.max(...xs) || mid.on.y + CURVE_TOLERANCE < Math.min(...ys) || mid.on.y - CURVE_TOLERANCE > Math.max(...ys)) return split();
        // Where the ray from the edge through its moved point meets the curve.
        const vec = { x: mid.p.x - mid.on.x, y: mid.p.y - mid.on.y };
        const r = quad.map((p) => (p.y - mid.on.y) * vec.x - (p.x - mid.on.x) * vec.y);
        const [A, B, C] = [r[2] + r[0] - 2 * r[1], 2 * (r[1] - r[0]), r[0]];
        const roots: number[] = [];
        if (Math.abs(A) < 1e-12) {
            if (Math.abs(B) > 1e-12) roots.push(-C / B);
        } else {
            const disc = B * B - 4 * A * C;
            if (disc >= 0) roots.push((-B + Math.sqrt(disc)) / (2 * A), (-B - Math.sqrt(disc)) / (2 * A));
        }
        const inside = roots.filter((u) => u > 0 && u < 1);
        if (inside.length !== 1) return split();
        if (near(mid.on, quadAt(quad, inside[0]), CURVE_TOLERANCE * (1 - Math.abs(inside[0] - 0.5) * 2))) return sharp ? split() : void out.push(quad);
        split();
    };
    build(0, 1, 0);
    return out;
}

/** How many points each quadratic curve of the print edge is drawn with. */
const CURVE_POINTS = 48;

/**
 * The print edge of a closed run of cuts that goes anticlockwise on screen: every cut moved out by `b` and joined
 * to the next (mitred, or cut off square past the limit, at an outside corner; through the corner itself at an
 * inside one), then the outline of all the board that covers. Where two parts of the sheet stand nearer than two
 * bleeds their print runs together, as it does on Pacdora's sheet.
 */
function grow(segs: Seg[], b: number): Pt[][] {
    type Piece = { points: Pt[]; from: Pt; to: Pt; corner: Pt };
    const pieces: Piece[] = segs.map((s) => {
        if (s.c) {
            const quads = movedRound(s, b);
            const points = [quads[0][0]];
            for (const q of quads) for (let k = 1; k <= CURVE_POINTS; k++) points.push(quadAt(q, k / CURVE_POINTS));
            return { points, from: quarterAt(s, 0).d, to: quarterAt(s, 1).d, corner: s.b };
        }
        const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
        const d = { x: (s.b.x - s.a.x) / len, y: (s.b.y - s.a.y) / len };
        return { points: [{ x: s.a.x - d.y * b, y: s.a.y + d.x * b }, { x: s.b.x - d.y * b, y: s.b.y + d.x * b }], from: d, to: d, corner: s.b };
    });
    const ring: Pt[] = [];
    pieces.forEach((piece, i) => {
        const next = pieces[(i + 1) % pieces.length];
        ring.push(...piece.points);
        const [end, start] = [piece.points.at(-1)!, next.points[0]];
        if (Math.hypot(end.x - start.x, end.y - start.y) < 1e-9) return;
        const turn = cross(piece.to, next.from);
        // A left turn (in these coordinates) is an inside corner: the two moved cuts cross, the corner is under both.
        if (turn > 0) return void ring.push(piece.corner);
        const cos = piece.to.x * next.from.x + piece.to.y * next.from.y;
        if (Math.abs(turn) < 1e-12 || Math.sqrt(2 / (1 + cos)) > MITRE_LIMIT) return;
        const u = cross({ x: start.x - end.x, y: start.y - end.y }, next.from) / turn;
        ring.push({ x: end.x + piece.to.x * u, y: end.y + piece.to.y * u });
    });
    const outlines = union([ring]);
    return outlines.length ? outlines : [ring];
}

export type Fefco0471Side = 'left' | 'right';

export type Fefco0471Drawing = {
    width: number;
    height: number;
    bleedMm: number;
    board: Fefco0471Board;
    rules: Fefco0471Rules;
    /** The outline, then on flute the two slots: closed. */
    cut: Pt[][];
    /** The cuts between an inner wall and the lid and between a floor flap and the base, then on paperboard the slots, cut on three sides: open lines. */
    openCut: Pt[][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, [number, number, number, number]>;
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    /** Where a locking tab joins its inner wall: [x1, y1, x2, y2]. */
    tabRoots: Record<Fefco0471Side, [number, number, number, number]>;
    /** The print edge at any bleed: its outline, and any island of bare board inside it. */
    printEdge: (bleed: number) => Pt[][];
    /** The upright lines the drawing is built on, left half: inner wall's edge, front flap's end, slot's ends, base's corner, back wall's crease, ear's crease, front wall's crease, ear's end. */
    x: { wall: number; flapEnd: number; tabLeft: number; tabRight: number; base: number; back: number; ear: number; front: number; earEnd: number; middle: number };
    /** The levels, top to bottom. */
    y: { earFoot: number; lidFront: number; tabTop: number; tabFoot: number; rim: number; lid: number; wallTop: number; wallFoot: number; base: number; floorEnd: number; front: number; frontFlap: number; frontFlapEnd: number };
    /** The middle of the round corner of the left ear, and the centre of that round. */
    marks: { earCorner: Pt; earCentre: Pt };
};

export function fefco0471Drawing(L: number, W: number, H: number, board: Fefco0471Board, rules = fefco0471Rules(L, W, H, board)): Fefco0471Drawing {
    const { t, flute, fit, slot } = board;
    const { bottomFlap, frontInset, sideFlap, ear, earRadius, tab, foldOffset, secondOffset, lidOffset } = rules;

    /* Across, left half. A side wall is as long as the width less a board plus half the fit; the base starts a fold offset before its crease. */
    const xS = W - t + fit / 2;
    const x0 = xS - foldOffset;
    const xT = x0 + t, xF = x0 + frontInset, xFlap = xF - sideFlap;
    const width = 2 * x0 + L, cx = width / 2;
    const tabL = xS / 2 - tab / 2, tabR = xS / 2 + tab / 2;

    /* Down: lid front flap | lid | back wall | base | front wall. */
    const yA = H - lidOffset;
    const yC = H + W + t, yD = yC + secondOffset;
    const yBack = yD + H - 2 * t, yBase = yBack + secondOffset;
    const yF = yBase + W, yFront = yF + lidOffset;
    const height = yFront + H - t - fit;
    // An inner wall is three boards lower than the height, above its rim (flute) or its crease (paperboard); the
    // corner at the end of its top crease is cut off over the width of a slot on both.
    const yRim = yD - slot;
    const yTab = (flute ? yRim : yD) - (H - 3 * t);
    const yTip = yTab - board.tabHigh;
    const yFloor = yBack + bottomFlap;
    const yEar = yA - earRadius;

    /* The left half of the outline, from the middle of the top edge round to the middle of the bottom edge. */
    const halfCut = new Trace({ x: cx, y: 0 })
        .to(xT + t, 0).to(xT, t)
        .arc(xT, yEar, ear, yEar - t, 270, 180).arc(xT - ear + earRadius, yEar, earRadius, earRadius, 180, 90)
        .to(xT, yA).to(x0, H).to(x0, yTab)
        .to(tabR, yTab).to(tabR - board.slant, yTip).to(tabL + board.slant, yTip).to(tabL, yTab)
        .to(t, yTab).to(t, yRim).to(0, yD).to(0, yBack).to(t, yBase).to(t, yFloor).to(x0, yFloor)
        .to(x0, yF).to(xF, yFront).to(xFlap, yFront).to(xFlap, height - t).to(x0, height - t).to(xF, height).to(cx, height).segs;
    const flipped = (segs: Seg[]): Seg[] => segs.map((s) => {
        const p = (q: Pt): Pt => ({ x: width - q.x, y: q.y });
        return s.c ? { ...s, a: p(s.a), b: p(s.b), c: p(s.c), from: 180 - s.from!, to: 180 - s.to! } : { a: p(s.a), b: p(s.b) };
    });
    const outline = [...halfCut, ...back(flipped(halfCut))];

    const mirror = (list: Pt[], fx: boolean): Pt[] => (fx ? list.map((p) => ({ x: width - p.x, y: p.y })) : list);
    const rect = (xa: number, ya: number, xb: number, yb: number): Pt[] => [{ x: xa, y: ya }, { x: xb, y: ya }, { x: xb, y: yb }, { x: xa, y: yb }];
    const sides: [Fefco0471Side, boolean][] = [['left', false], ['right', true]];

    const cut: Pt[][] = [sample(outline)];
    const openCut: Pt[][] = [];
    for (const [, fx] of sides) {
        openCut.push(mirror([{ x: x0, y: yTab }, { x: x0, y: yC }, { x: xS, y: yD }], fx));
        openCut.push(mirror([{ x: xS, y: yBack }, { x: x0, y: yBase }, { x: x0, y: yFloor }], fx));
    }
    for (const [, fx] of sides) {
        // Flute: the slot is cut out. Paperboard: cut on three sides, its tongue stays on the side wall.
        if (flute) cut.push(mirror(rect(tabL, yBack, tabR, yBack + slot), fx));
        else openCut.push(mirror([{ x: tabL, y: yBack }, { x: tabL, y: yBack + slot }, { x: tabR, y: yBack + slot }, { x: tabR, y: yBack }], fx));
    }

    /* Creases. */
    const scores: Record<string, [number, number, number, number]> = {};
    const score = (id: string, xa: number, ya: number, xb: number, yb: number, fx = false) => {
        const [p, q] = mirror([{ x: xa, y: ya }, { x: xb, y: yb }], fx);
        scores[id] = [p.x, p.y, q.x, q.y];
    };
    score('lid-front', x0, H, width - x0, H);
    score('lid', x0, yC, width - x0, yC);
    score('base-back', x0, yBase, width - x0, yBase);
    score('base-front', x0, yF, width - x0, yF);
    for (const [side, fx] of sides) {
        score(`ear-${side}`, xT, t, xT, yA, fx);
        score(`back-${side}`, xS, yD, xS, yBack, fx);
        score(`wall-top-${side}`, 0, yD, xS, yD, fx);
        // The side wall's lower crease stops at the slot.
        score(`wall-foot-${side}-1`, 0, yBack, tabL, yBack, fx);
        score(`wall-foot-${side}-2`, tabR, yBack, xS, yBack, fx);
        score(`front-${side}`, xF, yFront, xF, height, fx);
        if (flute) score(`rim-${side}`, t, yRim, x0, yRim, fx);
    }

    /* Faces. */
    const points = (segs: Seg[]) => [segs[0].a, ...sample(segs)];
    const faces: Record<string, Pt[]> = {};
    faces.base = rect(x0, yBase, width - x0, yF);
    faces.lid = rect(x0, H, width - x0, yC);
    faces.back = [{ x: x0, y: yC }, { x: width - x0, y: yC }, { x: width - xS, y: yD }, { x: width - xS, y: yBack }, { x: width - x0, y: yBase }, { x: x0, y: yBase }, { x: xS, y: yBack }, { x: xS, y: yD }];
    faces['lid-front'] = [{ x: xT, y: t }, { x: xT + t, y: 0 }, { x: width - xT - t, y: 0 }, { x: width - xT, y: t }, { x: width - xT, y: yA }, { x: width - x0, y: H }, { x: x0, y: H }, { x: xT, y: yA }];
    faces.front = [{ x: x0, y: yF }, { x: width - x0, y: yF }, { x: width - xF, y: yFront }, { x: width - xF, y: height }, { x: xF, y: height }, { x: xF, y: yFront }];
    const earFace = points(new Trace({ x: xT, y: t }).arc(xT, yEar, ear, yEar - t, 270, 180).arc(xT - ear + earRadius, yEar, earRadius, earRadius, 180, 90).to(xT, yA).segs);
    const tabEdge: Pt[] = [{ x: tabL, y: yTab }, { x: tabL + board.slant, y: yTip }, { x: tabR - board.slant, y: yTip }, { x: tabR, y: yTab }];
    const tabRoots = {} as Record<Fefco0471Side, [number, number, number, number]>;
    const slotEdge: Pt[] = [{ x: tabL, y: yBack }, { x: tabL, y: yBack + slot }, { x: tabR, y: yBack + slot }, { x: tabR, y: yBack }];
    for (const [side, fx] of sides) {
        faces[`ear-${side}`] = mirror(earFace, fx);
        // Paperboard: the tongue of the slot stays on the side wall, past its crease.
        faces[`wall-${side}`] = mirror([{ x: 0, y: yD }, { x: xS, y: yD }, { x: xS, y: yBack }, ...(flute ? [] : [...slotEdge].reverse()), { x: 0, y: yBack }], fx);
        faces[`floor-${side}`] = mirror([{ x: 0, y: yBack }, ...slotEdge, { x: xS, y: yBack }, { x: x0, y: yBase }, { x: x0, y: yFloor }, { x: t, y: yFloor }, { x: t, y: yBase }], fx);
        if (flute) {
            faces[`rim-${side}`] = mirror([{ x: 0, y: yD }, { x: t, y: yRim }, { x: x0, y: yRim }, { x: x0, y: yC }, { x: xS, y: yD }], fx);
            faces[`inner-${side}`] = mirror([{ x: t, y: yRim }, { x: t, y: yTab }, ...tabEdge, { x: x0, y: yTab }, { x: x0, y: yRim }], fx);
        } else {
            // One crease only: the tab is a piece of its own, bent back while the wall is turned over.
            faces[`inner-${side}`] = mirror([{ x: 0, y: yD }, { x: t, y: yRim }, { x: t, y: yTab }, { x: x0, y: yTab }, { x: x0, y: yC }, { x: xS, y: yD }], fx);
            faces[`tab-${side}`] = mirror(tabEdge, fx);
        }
        const [a, b] = mirror([{ x: tabL, y: yTab }, { x: tabR, y: yTab }], fx);
        tabRoots[side] = [a.x, a.y, b.x, b.y];
        faces[`front-flap-${side}`] = mirror([{ x: xF, y: yFront }, { x: xF, y: height }, { x: x0, y: height - t }, { x: xFlap, y: height - t }, { x: xFlap, y: yFront }], fx);
    }

    return {
        width, height, bleedMm: board.bleedMm, board, rules,
        cut, openCut, scores, faces, tabRoots,
        printEdge: (b: number) => grow(outline, b),
        x: { wall: t, flapEnd: xFlap, tabLeft: tabL, tabRight: tabR, base: x0, back: xS, ear: xT, front: xF, earEnd: xT - ear, middle: cx },
        y: { earFoot: yA, lidFront: H, tabTop: yTip, tabFoot: yTab, rim: yRim, lid: yC, wallTop: yD, wallFoot: yBack, base: yBase, floorEnd: yFloor, front: yF, frontFlap: yFront, frontFlapEnd: height - t },
        marks: { earCorner: at({ x: xT - ear + earRadius, y: yEar }, earRadius, earRadius, 135), earCentre: { x: xT - ear + earRadius, y: yEar } },
    };
}
