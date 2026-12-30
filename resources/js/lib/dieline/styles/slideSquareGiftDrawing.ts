import type { Pt } from '@/types/design';
import { offset, signedArea } from '../geometry';

/**
 * Pacdora 16302001 (slide square gift box) as a drawing for any size and paper.
 *
 *   one sheet, two loose pieces side by side
 *
 *        petals                              [tongue]
 *      .-^-^-.                         [flap][inner wall][flap]
 *    (  [wall]  )                            [  wall  ]
 *   ( [w][base][w] )   20 mm   [tongue][inner][wall][ base ][wall][inner][tongue]
 *    (  [wall]  )                            [  wall  ]
 *      `-v-v-'                         [flap][inner wall][flap]
 *                                            [tongue]
 *   the scalloped piece                the cross-shaped tray (its left and right walls
 *   (corner fans of four petals)       carry a dust flap on each side)
 *
 * Every part is a rule in the Manufacture length and height and the board's thickness, read off Pacdora's
 * own DXF exports (four sizes), its page drawing on 12 paper stocks and three later readings of other sizes
 * (docs/pacdora-reverse-engineering/slide-square-gift-16302001.md). The box is square: there is no width.
 *
 * The drawing is made in the page's own frame: millimetres, y down, the cut's left and top edges at 0.
 */

/* ---------------------------------------------------------------------------------------------- */
/* Rules                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

/** The scalloped piece: each wall ends in two round petals, each a quarter of the length in radius (20, 25, 32.5 at 80, 100, 130). */
export const PETAL_SHARE = 4;
/** A corner fan is a quarter circle of the wall's height, cut into this many petals by creases from the corner. */
export const FAN_PETALS = 4;
/** The tray's floor is this much longer and wider than the scalloped piece's (85, 105, 135 at 80, 100, 130; the same on every paper). */
export const TRAY_PLAY = 5;
/**
 * The tray's wall is this much lower than the height (70, 90, 120, 140 at 80, 100, 130, 150 cubed; 130 at
 * 130 x 130 x 140), and never higher than the tray's floor is wide: see `trayWall`.
 */
export const TRAY_WALL_UNDER = 10;
/**
 * A lock tongue is a sixth of the tray's floor deep, to the whole millimetre (a half going up), and never over 15 mm:
 * 11 mm at a length of 60, 13 at 70 and 75, 14 at 80, 15 at 85, 100, 130 and 150 (60, 75 and 85 read on 2026-12-24;
 * they rule out 6 mm and a tenth of the length, which gives 12, 13.5 and 14.5 there). On a small box it is never under
 * 10 mm: 10 at lengths of 40, 45, 50 and 55 (a sixth gives 8, 8, 9, 10), read on the range sweep of 24 December 2026.
 */
export const TONGUE = { depth: 15, floorShare: 6, least: 10 };
/** The end tongues taper at 15° a side; the side tongues are cut back at 45° by their own depth. */
export const TONGUE_TAPER_DEG = 15;
/** A dust flap, and a side flap of an end wall, is this share of the tray's floor deep (34, 42, 54 at 80, 100, 130). */
export const FLAP_SHARE = 0.4;
/**
 * A dust flap starts this far along its wall from the floor crease, and its corner there is as far past the flap's
 * own crease (the corner is 2.8 mm off the floor line on 0.2 mm board and 2.5 mm on 0.5 mm, read on all 12 stocks).
 */
export const DUST_INSET = 3;
/** A side wall's inner half narrows over this length from the wall's top crease. */
export const INNER_LEAD = 3;
/** The two pieces lie this far apart on the sheet. */
export const PIECE_GAP = 20;
/** Print bleed on paper. */
export const BLEED = 3;

const EPS = 1e-9;

/**
 * Height of the tray's wall: 10 mm under the height, and at most the width of the tray's own floor (the length and
 * 5 mm). Read on Pacdora's drawings: H − 10 at 80, 100, 130, 150 cubed and 130 x 130 x 140; 155 at 150 x 150 x 165
 * (both rules give it); 75 at 70 x 70 x 140, where H − 10 would be 130.
 */
export function trayWall(L: number, H: number): number {
    return Math.min(H - TRAY_WALL_UNDER, L + TRAY_PLAY);
}

export type SlideSquareGiftRules = {
    /** Scalloped piece: half its floor, its wall's height, a wall petal's radius, a fan petal's radius. */
    floor: number;
    wall: number;
    petal: number;
    fanPetal: number;
    /** Tray: half its floor, its wall's height, a tongue's depth, a flap's depth. */
    trayFloor: number;
    trayWall: number;
    tongue: number;
    flap: number;
};

export function slideSquareGiftRules(L: number, H: number): SlideSquareGiftRules {
    const wall = H - L / PETAL_SHARE;
    const tray = trayWall(L, H);
    return {
        floor: L / 2, wall, petal: L / PETAL_SHARE, fanPetal: wall * Math.sin(Math.PI / (4 * FAN_PETALS)),
        trayFloor: (L + TRAY_PLAY) / 2, trayWall: tray, tongue: Math.min(TONGUE.depth, Math.max(TONGUE.least, Math.floor((L + TRAY_PLAY) / TONGUE.floorShare + 0.5 + 1e-9))),
        // To the whole millimetre: 49 at a length of 117 (48.8), read on Pacdora's drawing (range sweep, 24 December 2026).
        flap: Math.floor(FLAP_SHARE * (L + TRAY_PLAY) + 0.5 + 1e-9),
    };
}

/* ---------------------------------------------------------------------------------------------- */
/* Curves                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

const p = (x: number, y: number): Pt => ({ x, y });
const polar = (c: Pt, r: number, a: number): Pt => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });

/** How near the knife's straight pieces keep to a round edge, mm: as fine as the other boxes' outlines. */
const CUT_NEAR = 0.0005;
/**
 * How near a face's outline keeps to a round edge, mm. The faces are what the editor fills and the 3D view folds: the
 * knife itself is drawn from the finer outline, so nothing printed or cut is this coarse.
 */
const FACE_NEAR = 0.01;

/**
 * Points on an arc about `c` from angle `from` to `to` (radians, y down), within `near` mm of the curve. Both ends
 * included, and its middle (an even number of pieces), so a half circle keeps its tip.
 */
function arcPoints(c: Pt, r: number, from: number, to: number, near = CUT_NEAR): Pt[] {
    const sweep = to - from;
    const n = 2 * Math.max(4, Math.ceil(Math.abs(sweep) / Math.sqrt(8 * near / Math.max(r, 1e-6)) / 2));
    return Array.from({ length: n + 1 }, (_, i) => polar(c, r, from + sweep * i / n));
}

/** A half circle from `a` to `b`, clockwise on the sheet (y down). The first point is left out. */
function petal(a: Pt, b: Pt, near = CUT_NEAR): Pt[] {
    const c = p((a.x + b.x) / 2, (a.y + b.y) / 2), r = Math.hypot(b.x - a.x, b.y - a.y) / 2;
    const from = Math.atan2(a.y - c.y, a.x - c.x);
    return arcPoints(c, r, from, from + Math.PI, near).slice(1);
}

/* ---------------------------------------------------------------------------------------------- */
/* The scalloped piece's print edge                                                               */
/* ---------------------------------------------------------------------------------------------- */

const f32 = Math.fround;
/**
 * Pacdora's print edge round the petals is not the petals moved out by the bleed: each petal is first turned into a
 * curve by a single-precision routine (the one in Skia and in Blink for an SVG arc), and for a half circle that
 * routine's centre is the square root of a rounding error away from the true one. The petal then stands up to a few
 * hundredths of a millimetre further in (0.029 mm on the 130 mm box), by an amount that follows the single-precision
 * rounding of the petal's own end points on the page. This reproduces that arithmetic step by step: it gives the
 * centre Pacdora's curve has, for all 24 petals on all 12 page drawings and in all four DXF exports.
 *
 * `a` and `b` are the petal's ends on the page (y down, clockwise), `r` its radius. Returned: the centre, the radius
 * and the angles the curve really has.
 */
function pageArc(a: Pt, b: Pt, r: number): { c: Pt; r: number; from: number; sweep: number } {
    let rx = f32(r);
    const [x0, y0, x1, y1] = [f32(a.x), f32(a.y), f32(b.x), f32(b.y)];
    // Radii too small for the chord are scaled up.
    const mx = f32(f32(x0 - x1) * 0.5), my = f32(f32(y0 - y1) * 0.5), square = f32(rx * rx);
    const scale = f32(f32(f32(mx * mx) / square) + f32(f32(my * my) / square));
    if (scale > 1) rx = f32(rx * f32(Math.sqrt(scale)));
    const inv = f32(1 / rx);
    const [ux0, uy0, ux1, uy1] = [f32(x0 * inv), f32(y0 * inv), f32(x1 * inv), f32(y1 * inv)];
    const dx = f32(ux1 - ux0), dy = f32(uy1 - uy0);
    const d = f32(f32(dx * dx) + f32(dy * dy));
    const factor = f32(Math.sqrt(Math.max(f32(f32(1 / d) - 0.25), 0)));
    const cx = f32(f32(f32(ux0 + ux1) * 0.5) - f32(dy * factor)), cy = f32(f32(f32(uy0 + uy1) * 0.5) + f32(dx * factor));
    const from = Math.atan2(uy0 - cy, ux0 - cx);
    let sweep = Math.atan2(uy1 - cy, ux1 - cx) - from;
    if (sweep < 0) sweep += 2 * Math.PI;
    return { c: p(cx * rx, cy * rx), r: rx, from, sweep };
}

type Quad = [Pt, Pt, Pt];
const quadAt = ([a, b, c]: Quad, t: number): Pt => {
    const s = 1 - t;
    return { x: s * s * a.x + 2 * s * t * b.x + t * t * c.x, y: s * s * a.y + 2 * s * t * b.y + t * t * c.y };
};

/** The curve is cut into pieces of at most a third of a turn, and a piece is halved until its curve is this near the true one (mm). */
const STROKE_NEAR = 0.25;

/**
 * A petal moved out by `bleed`, as the quadratic curves Pacdora draws: four to the half circle (an eighth of a turn
 * each) up to a radius of about 75 mm with the bleed, each with its ends on the circle and its middle point where the
 * tangents at its ends cross; past that a curve is halved again. Only the four-curve case was seen (14.6 to 35.5 mm).
 */
function petalEdge(a: Pt, b: Pt, r: number, bleed: number): Quad[] {
    const arc = pageArc(a, b, r), R = arc.r + bleed;
    const pieces = Math.max(1, Math.ceil(Math.abs(arc.sweep) / (2 * Math.PI / 3) - EPS));
    const width = arc.sweep / pieces, half = width / 2, weight = Math.cos(half);
    // Where on its piece the rational curve is at `t`: an angle from the piece's start.
    const angleAt = (t: number) => {
        const s = 1 - t;
        return Math.atan2(2 * weight * t * s * Math.tan(half) + t * t * Math.sin(width), s * s + 2 * weight * t * s + t * t * Math.cos(width));
    };
    // Whether a curve is near enough to the true one, tried where the piece's own middle lies (at angle `at`): either
    // the curve's middle is within STROKE_NEAR of the true point there, or the curve passes it, on the line through the
    // centre, within STROKE_NEAR less by how far along from its middle it does so.
    const near = (quad: Quad, at: number) => {
        const truth = polar(arc.c, R, at), mid = quadAt(quad, 0.5);
        if (Math.hypot(mid.x - truth.x, mid.y - truth.y) <= STROKE_NEAR) return true;
        const side = quad.map(q => (q.y - truth.y) * Math.cos(at) - (q.x - truth.x) * Math.sin(at));
        const A = side[2] + side[0] - 2 * side[1], B = 2 * (side[1] - side[0]), C = side[0];
        const roots = (Math.abs(A) < 1e-12 ? [-C / B] : [1, -1].map(sign => (-B + sign * Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A))).filter(u => u > 0 && u < 1);
        if (roots.length !== 1) return false;
        const on = quadAt(quad, roots[0]);
        return Math.hypot(on.x - truth.x, on.y - truth.y) <= STROKE_NEAR * (1 - Math.abs(roots[0] - 0.5) * 2);
    };
    const out: Quad[] = [];
    const add = (start: number, t0: number, t1: number, depth: number) => {
        const a0 = start + angleAt(t0), a1 = start + angleAt(t1), delta = (a1 - a0) / 2;
        const quad: Quad = [polar(arc.c, R, a0), polar(arc.c, R / Math.cos(delta), a0 + delta), polar(arc.c, R, a1)];
        if (depth >= 6 || near(quad, start + angleAt((t0 + t1) / 2))) out.push(quad);
        else {
            add(start, t0, (t0 + t1) / 2, depth + 1);
            add(start, (t0 + t1) / 2, t1, depth + 1);
        }
    };
    for (let i = 0; i < pieces; i++) add(arc.from + i * width, 0, 1, 0);
    return out;
}

/** Where curve `a` (near its end) crosses curve `b` (near its start): the piece and the place on it, for each. */
function crossing(a: Quad[], b: Quad[]): { ai: number; at: number; bi: number; bt: number } | null {
    const STEPS = 24;
    for (let ai = a.length - 1; ai >= 0; ai--) {
        for (let bi = 0; bi < b.length; bi++) {
            for (let i = STEPS - 1; i >= 0; i--) {
                const p0 = quadAt(a[ai], i / STEPS), p1 = quadAt(a[ai], (i + 1) / STEPS);
                for (let j = 0; j < STEPS; j++) {
                    const q0 = quadAt(b[bi], j / STEPS), q1 = quadAt(b[bi], (j + 1) / STEPS);
                    const den = (p1.x - p0.x) * (q1.y - q0.y) - (p1.y - p0.y) * (q1.x - q0.x);
                    if (Math.abs(den) < 1e-12) continue;
                    const u = ((q0.x - p0.x) * (q1.y - q0.y) - (q0.y - p0.y) * (q1.x - q0.x)) / den;
                    const v = ((q0.x - p0.x) * (p1.y - p0.y) - (q0.y - p0.y) * (p1.x - p0.x)) / den;
                    if (u < -1e-9 || u > 1 + 1e-9 || v < -1e-9 || v > 1 + 1e-9) continue;
                    // Newton on the two curves themselves from the chords' crossing.
                    let s = (i + u) / STEPS, t = (j + v) / STEPS;
                    for (let k = 0; k < 8; k++) {
                        const A = quadAt(a[ai], s), B = quadAt(b[bi], t);
                        const dA = tangent(a[ai], s), dB = tangent(b[bi], t);
                        const det = dA.x * -dB.y - dA.y * -dB.x;
                        if (Math.abs(det) < 1e-14) break;
                        const ex = B.x - A.x, ey = B.y - A.y;
                        s += (ex * -dB.y - ey * -dB.x) / det;
                        t += (dA.x * ey - dA.y * ex) / det;
                    }
                    return { ai, at: Math.min(1, Math.max(0, s)), bi, bt: Math.min(1, Math.max(0, t)) };
                }
            }
        }
    }
    return null;
}
const tangent = ([a, b, c]: Quad, t: number): Pt => ({ x: 2 * (1 - t) * (b.x - a.x) + 2 * t * (c.x - b.x), y: 2 * (1 - t) * (b.y - a.y) + 2 * t * (c.y - b.y) });

/**
 * The print edge of the scalloped piece: every petal moved out, and each cut off where it meets the next (between
 * two petals the outline turns inwards, so their edges cross and nothing joins them).
 */
function scallopEdge(ends: Pt[], radii: number[], bleed: number): Pt[] {
    const n = radii.length;
    const curves = radii.map((r, i) => petalEdge(ends[i], ends[(i + 1) % n], r, bleed));
    const cuts = curves.map((curve, i) => crossing(curve, curves[(i + 1) % n]));
    const QUAD_STEPS = 32;
    const out: Pt[] = [];
    curves.forEach((curve, i) => {
        const start = cuts[(i + n - 1) % n], end = cuts[i];
        const [fromI, fromT] = start ? [start.bi, start.bt] : [0, 0];
        const [toI, toT] = end ? [end.ai, end.at] : [curve.length - 1, 1];
        for (let k = fromI; k <= toI; k++) {
            const t0 = k === fromI ? fromT : 0, t1 = k === toI ? toT : 1;
            const steps = Math.max(1, Math.ceil(QUAD_STEPS * (t1 - t0)));
            // A piece's first point is the last of the piece before it.
            for (let j = k === fromI ? 0 : 1; j <= steps; j++) out.push(quadAt(curve[k], t0 + (t1 - t0) * j / steps));
        }
    });
    return out.filter((q, i) => i === 0 || Math.hypot(q.x - out[i - 1].x, q.y - out[i - 1].y) > 1e-7);
}

/* ---------------------------------------------------------------------------------------------- */
/* The drawing                                                                                    */
/* ---------------------------------------------------------------------------------------------- */

export type Score = [number, number, number, number];

export type SlideSquareGiftDrawing = {
    width: number;
    height: number;
    rules: SlideSquareGiftRules;
    /** The two outlines, closed: the scalloped piece, then the tray. */
    cut: Pt[][];
    /** Crease lines [x1, y1, x2, y2], named. */
    scores: Record<string, Score>;
    /** One closed polygon per piece of board between creases. */
    faces: Record<string, Pt[]>;
    /** The print edges at `bleed`: the scalloped piece's, then the tray's. */
    printEdge: (bleed: number) => Pt[][];
    /** Each face drawn in by `safe`: what is printed inside these lines is clear of every cut and crease. */
    keepInside: (safe: number) => Pt[][];
    /** Centres of the two floors. */
    centre: { scallop: Pt; tray: Pt };
};

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
/** A quarter turn clockwise on the sheet about `c`, `n` times: what is drawn for the top is then the right, the bottom, the left. */
const turn = (c: Pt, n: number) => (q: Pt): Pt => {
    const [dx, dy] = [q.x - c.x, q.y - c.y];
    return n === 0 ? q : n === 1 ? p(c.x - dy, c.y + dx) : n === 2 ? p(c.x - dx, c.y - dy) : p(c.x + dy, c.y - dx);
};

export function slideSquareGiftDrawing(L: number, H: number, t: number, rules = slideSquareGiftRules(L, H)): SlideSquareGiftDrawing {
    const { floor: b, wall: S, petal: R, trayFloor: a, trayWall: T, tongue: D, flap } = rules;
    // The tray's arm from the middle of its floor to the tip of a tongue, and the scalloped piece's from its middle to a petal's top.
    // How far the scalloped piece reaches from its middle: to the tips of its wall petals, or, on a box taller than
    // about 1.84 times its length, to the corner petals beside them, which then stand out further. (Pacdora was read
    // only where the wall petals are the furthest: that the sheet then starts at the corner petals is ours.)
    const half = Math.PI / (4 * FAN_PETALS);
    const arm = a + 2 * T - t + D, reach = b + Math.max(S + R, S * (Math.cos(half) ** 2 + Math.sin(half)));
    // The two floors' bottom edges are level: the scalloped piece's middle is half the play below the tray's.
    const drop = a - b;
    const top = Math.max(0, reach - drop - arm);
    const scallop = p(reach, top + arm + drop), tray = p(2 * reach + PIECE_GAP + arm, top + arm);
    const width = 2 * reach + PIECE_GAP + 2 * arm, height = Math.max(2 * arm, top + arm + drop + reach);

    /* The scalloped piece. Drawn for the top wall and the fan at its right, then turned for the other three. */
    const { x: sx, y: sy } = scallop;
    const scores: Record<string, Score> = {};
    const faces: Record<string, Pt[]> = {};
    const line = (name: string, from: Pt, to: Pt) => { scores[name] = [from.x, from.y, to.x, to.y]; };
    const fan = Array.from({ length: FAN_PETALS + 1 }, (_, k) => {
        const angle = k * Math.PI / (2 * FAN_PETALS);
        return p(sx + b + S * Math.sin(angle), sy - b - S * Math.cos(angle));
    });
    const ends: Pt[] = [], radii: number[] = [];
    const outline: Pt[] = [];
    SIDES.forEach((side, n) => {
        const at = turn(scallop, n);
        const corner = at(p(sx + b, sy - b)), start = at(p(sx - b, sy - b - S)), mid = at(p(sx, sy - b - S)), end = at(p(sx + b, sy - b - S));
        const tips = fan.map(at);
        ends.push(start, mid, ...tips.slice(0, -1));
        radii.push(R, R, ...tips.slice(1).map(() => rules.fanPetal));
        outline.push(...petal(start, mid), ...petal(mid, end));
        faces[`wall-${side}`] = [at(p(sx - b, sy - b)), start, ...petal(start, mid, FACE_NEAR), ...petal(mid, end, FACE_NEAR), corner];
        line(`wall-${side}`, at(p(sx - b, sy - b)), corner);
        // The wall's two sides: the crease on its left is the last one of the fan before it.
        line(`fan-${side}-0`, corner, tips[0]);
        tips.slice(1).forEach((tip, k) => {
            outline.push(...petal(tips[k], tip));
            faces[`fan-${side}-${k + 1}`] = [corner, tips[k], ...petal(tips[k], tip, FACE_NEAR)];
            if (k + 1 < FAN_PETALS) line(`fan-${side}-${k + 1}`, corner, tip);
        });
        line(`fan-${side}-${FAN_PETALS}`, corner, tips[FAN_PETALS]);
    });
    faces['floor'] = [p(sx - b, sy - b), p(sx + b, sy - b), p(sx + b, sy + b), p(sx - b, sy + b)];

    /* The tray. Its top arm and its right arm, each drawn whole, then turned half round for the other two. */
    const { x: tx, y: ty } = tray;
    const taper = D * Math.tan(TONGUE_TAPER_DEG * Math.PI / 180);
    // The round relief at a floor corner: a circle of the board's thickness about the start of the side wall's dust
    // crease. The outline goes a quarter round it from the floor's corner to the crease's end, and on to where the
    // dust flap's edge, which runs from the flap's own corner, touches it. Upper corner of the right arm, y down.
    const reliefCentre = p(a + t, -a), dustCorner = p(a + DUST_INSET, -(a - t + DUST_INSET));
    const away = Math.hypot(dustCorner.x - reliefCentre.x, dustCorner.y - reliefCentre.y);
    const lean = Math.atan2(dustCorner.y - reliefCentre.y, dustCorner.x - reliefCentre.x) + Math.acos(Math.min(1, t / away));
    const round = t > EPS;
    const wallArc = round ? arcPoints(reliefCentre, t, Math.PI, Math.PI / 2) : [p(a, -a)];
    const flapArc = round ? arcPoints(reliefCentre, t, Math.PI / 2, lean) : [p(a, -a)];
    const down = (q: Pt) => p(q.x, -q.y);
    // Outline of the top arm, clockwise from its left floor corner to its right one (tray's own frame, y down).
    const endArm: Pt[] = [
        p(-a, -(a + T)), p(-(a - t), -(a + T + t)), p(-(a - t + flap), -(a + T + t)), p(-(a - t + flap), -(a + 2 * T - t)),
        p(-(a - t), -(a + 2 * T - t)), p(-(a - 3 * t), -(a + 2 * T - t)), p(-(a - 3 * t - taper), -arm),
        p(a - 3 * t - taper, -arm), p(a - 3 * t, -(a + 2 * T - t)), p(a - t, -(a + 2 * T - t)),
        p(a - t + flap, -(a + 2 * T - t)), p(a - t + flap, -(a + T + t)), p(a - t, -(a + T + t)), p(a, -(a + T)), p(a, -a),
    ];
    // Outline of the right arm from the floor's upper right corner to the middle of its tongue's end; the lower half is its mirror image.
    const halfArm: Pt[] = [
        ...wallArc.slice(1), ...flapArc.slice(1), dustCorner, p(a + DUST_INSET, -(a - t + flap)), p(a + T - t, -(a - t + flap)),
        p(a + T - t, -a), p(a + T, -(a - t)), p(a + T + INNER_LEAD, -(a - 2 * t)), p(a + 2 * T - t, -(a - 2 * t)),
        p(a + 2 * T - t, -(a - 4 * t)), p(arm, -(a - 4 * t - D)),
    ];
    const sideArm: Pt[] = [...halfArm, ...halfArm.map(down).reverse(), p(a, a)];
    const place = (n: number) => (q: Pt): Pt => turn(tray, n)(p(tx + q.x, ty + q.y));
    const trayOutline = [...endArm.map(place(0)), ...sideArm.map(place(0)), ...endArm.map(place(2)), ...sideArm.map(place(2))];

    faces['tray-floor'] = [p(-a, -a), p(a, -a), p(a, a), p(-a, a)].map(place(0));
    for (const [side, n] of [['top', 0], ['bottom', 2]] as const) {
        const at = place(n);
        const face = (name: string, points: Pt[]) => { faces[`tray-${side}${name}`] = points.map(at); };
        const score = (name: string, x1: number, y1: number, x2: number, y2: number) => line(`tray-${side}${name}`, at(p(x1, y1)), at(p(x2, y2)));
        const y1 = -(a + T), y2 = -(a + T + t), y3 = -(a + 2 * T - t);
        face('', [p(-a, -a), p(-a, y1), p(a, y1), p(a, -a)]);
        face('-inner', [p(-a, y1), p(-(a - t), y2), p(-(a - t), y3), p(-(a - 3 * t), y3), p(a - 3 * t, y3), p(a - t, y3), p(a - t, y2), p(a, y1)]);
        face('-flap-left', [p(-(a - t), y2), p(-(a - t + flap), y2), p(-(a - t + flap), y3), p(-(a - t), y3)]);
        face('-flap-right', [p(a - t, y2), p(a - t, y3), p(a - t + flap, y3), p(a - t + flap, y2)]);
        face('-tongue', [p(-(a - 3 * t), y3), p(-(a - 3 * t - taper), -arm), p(a - 3 * t - taper, -arm), p(a - 3 * t, y3)]);
        score('', -a, -a, a, -a);
        score('-inner', -a, y1, a, y1);
        score('-flap-left', -(a - t), y2, -(a - t), y3);
        score('-flap-right', a - t, y3, a - t, y2);
        score('-tongue', -(a - 3 * t), y3, a - 3 * t, y3);
    }
    for (const [side, n] of [['right', 0], ['left', 2]] as const) {
        const at = place(n);
        const face = (name: string, points: Pt[]) => { faces[`tray-${side}${name}`] = points.map(at); };
        const score = (name: string, x1: number, y1: number, x2: number, y2: number) => line(`tray-${side}${name}`, at(p(x1, y1)), at(p(x2, y2)));
        const x1 = a + T, x2 = a + 2 * T - t, w = a - t;
        face('', [...wallArc, p(x1, -w), p(x1, w), ...wallArc.map(down).reverse()]);
        face('-inner', [p(x1, -w), p(x1 + INNER_LEAD, -(a - 2 * t)), p(x2, -(a - 2 * t)), p(x2, -(a - 4 * t)), p(x2, a - 4 * t), p(x2, a - 2 * t), p(x1 + INNER_LEAD, a - 2 * t), p(x1, w)]);
        face('-tongue', [p(x2, -(a - 4 * t)), p(arm, -(a - 4 * t - D)), p(arm, a - 4 * t - D), p(x2, a - 4 * t)]);
        // A dust flap: from the end of its crease at the floor, round the relief to where its edge touches it, and on round.
        const dust = [p(a + t, -w), ...flapArc.slice(1), dustCorner, p(a + DUST_INSET, -(w + flap)), p(x1 - t, -(w + flap)), p(x1 - t, -a), p(x1, -w)];
        face('-dust-a', dust);
        face('-dust-b', dust.map(down).reverse());
        score('', a, -a, a, a);
        score('-dust-a', a + t, -w, x1, -w);
        score('-inner', x1, -w, x1, w);
        score('-dust-b', x1, w, a + t, w);
        score('-tongue', x2, -(a - 4 * t), x2, a - 4 * t);
    }

    const printEdge = (bleed: number): Pt[][] => {
        if (bleed <= 0) return [];
        // The tray's edge is its outline moved out with square (mitred) corners; where two of its edges are nearer than
        // twice the bleed (the 3 mm gap beside a dust flap) the print fills the gap.
        const grown = offset([trayOutline], bleed).sort((m, n) => Math.abs(signedArea(n)) - Math.abs(signedArea(m)));
        return [scallopEdge(ends, radii, bleed), ...grown.slice(0, 1)];
    };

    const keepInside = (safe: number): Pt[][] => {
        // A wall with its two petals, drawn in: straight sides, each petal's round edge about the same centre, and
        // a round of the same `safe` about the point where the two petals meet.
        const walls = R - safe > 0.01 && S > safe;
        const wall = (n: number): Pt[] => {
            const at = turn(scallop, n), y = sy - b - S;
            const inner = (cx: number) => arcPoints(p(cx, y), R - safe, Math.PI, 2 * Math.PI, FACE_NEAR);
            return [p(sx - b + safe, sy - b - safe), ...inner(sx - R), ...arcPoints(p(sx, y), safe, Math.PI, 0, FACE_NEAR).slice(1, -1), ...inner(sx + R), p(sx + b - safe, sy - b - safe)].map(at);
        };
        const others = Object.entries(faces).filter(([name]) => !walls || !/^wall-/.test(name)).map(([, face]) => face);
        return [...(walls ? SIDES.map((_, n) => wall(n)) : []), ...offset(others, -safe)];
    };

    return { width, height, rules, cut: [outline, trayOutline], scores, faces, printEdge, keepInside, centre: { scallop, tray } };
}
