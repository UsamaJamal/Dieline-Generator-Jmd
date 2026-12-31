import type { Pt } from '@/types/design';
import { signedArea, union as plainUnion } from './geometry';
import { strokedArc, type StrokedArc } from './strokedArc';
import { CURVE_POINTS, movedCurve, quadAt, quarterAt } from './styles/fefco0471Drawing';

/** A corner's point stands at most this many bleeds from the cut's corner; a sharper one is cut off square. */
const MITRE_LIMIT = 4;

/** `finer`: the union's points rounded to a hundred-thousandth of a millimetre in place of a thousandth. */
const FINER = 100;
const scaled = (polygons: Pt[][], by: number) => polygons.map((ring) => ring.map((p) => ({ x: p.x * by, y: p.y * by })));
const fineUnion = (polygons: Pt[][]) => scaled(plainUnion(scaled(polygons, FINER)), 1 / FINER);

/** How far a corner's piece lies over the two bands beside it (mm). */
const SEAM = 0.01;

/** One line or curve of an outline: its point and direction at `u` from 0 to 1, and for a round of a drawing's own run the whole round's numbers and which third of a turn this is. */
type Part = { from: Pt; to: Pt; at: (u: number) => { p: Pt; d: Pt }; line: boolean; round?: StrokedArc; piece?: number };

const unit = (x: number, y: number): Pt => {
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
};

function line(a: Pt, b: Pt): Part {
    const d = unit(b.x - a.x, b.y - a.y);
    return { from: a, to: b, line: true, at: (u) => ({ p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, d }) };
}

function quadratic(a: Pt, c: Pt, b: Pt): Part {
    return {
        from: a, to: b, line: false,
        at: (u) => ({
            p: quadAt([a, c, b], u),
            d: unit((1 - u) * (c.x - a.x) + u * (b.x - c.x), (1 - u) * (c.y - a.y) + u * (b.y - c.y)),
        }),
    };
}

/** A circle's arc between two points (SVG's flags), in rounds of a third of a turn at most, as the stroker splits it. */
function arc(a: Pt, r: number, large: boolean, sweep: boolean, b: Pt): Part[] {
    const [hx, hy] = [(a.x - b.x) / 2, (a.y - b.y) / 2], R = Math.max(r, Math.hypot(hx, hy));
    const k = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, R * R - hx * hx - hy * hy) / (hx * hx + hy * hy));
    const c = { x: k * hy + (a.x + b.x) / 2, y: -k * hx + (a.y + b.y) / 2 };
    const deg = (p: Pt) => (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI;
    const start = deg(a);
    let turn = deg(b) - start;
    if (sweep && turn < 0) turn += 360;
    if (!sweep && turn > 0) turn -= 360;
    const count = Math.ceil(Math.abs(turn) / 120 - 1e-9);
    return Array.from({ length: count }, (_, i): Part => {
        const seg = { a, b, c, rx: R, ry: R, from: start + (turn * i) / count, to: start + (turn * (i + 1)) / count };
        return { from: i ? quarterAt(seg, 0).p : a, to: i === count - 1 ? b : quarterAt(seg, 1).p, line: false, at: (u) => quarterAt(seg, u) };
    });
}

/** One piece of a drawing's own run: a line, a round (`c` with a radius and its angles in degrees) or a quadratic curve (`q`). */
export type RunPiece = { a: Pt; b: Pt; c?: Pt; r?: number; rx?: number; ry?: number; from?: number; to?: number; q?: Pt };

function fromRun(run: RunPiece[]): Part[] {
    return run.flatMap((s): Part[] => {
        if (s.q) return [quadratic(s.a, s.q, s.b)];
        if (!s.c) return Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) > 1e-4 ? [line(s.a, s.b)] : [];
        const turn = s.to! - s.from!, count = Math.max(1, Math.ceil(Math.abs(turn) / 120 - 1e-9)), rx = s.rx ?? s.r!, ry = s.ry ?? s.r!;
        return Array.from({ length: count }, (_, i): Part => {
            const seg = { a: s.a, b: s.b, c: s.c, rx, ry, from: s.from! + (turn * i) / count, to: s.from! + (turn * (i + 1)) / count };
            return { from: i ? quarterAt(seg, 0).p : s.a, to: i === count - 1 ? s.b : quarterAt(seg, 1).p, line: false, at: (u) => quarterAt(seg, u), round: { a: s.a, b: s.b, rx, ry, from: s.from!, to: s.to! }, piece: i };
        });
    });
}

/** A closed outline of straight lines, quadratic curves and circle arcs, in capital (absolute) commands. */
function parts(d: string): Part[] {
    const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [], out: Part[] = [];
    let i = 0, command = '', at: Pt = { x: 0, y: 0 }, start = at;
    const next = () => Number(tokens[i++]), point = (): Pt => ({ x: next(), y: next() });
    const to = (part: Part) => { if (Math.hypot(part.to.x - part.from.x, part.to.y - part.from.y) > 1e-4) out.push(part); at = part.to; };
    while (i < tokens.length) {
        if (/[A-Za-z]/.test(tokens[i])) command = tokens[i++];
        if (command === 'M') { start = at = point(); command = 'L'; }
        else if (command === 'L') to(line(at, point()));
        else if (command === 'Q') to(quadratic(at, point(), point()));
        else if (command === 'A') { const r = next(); next(); next(); const large = next() === 1, sweep = next() === 1; arc(at, r, large, sweep, point()).forEach(to); }
        else if (command === 'Z') to(line(at, start));
        else throw new Error(`Print edge: command ${command} is not read`);
    }
    return out;
}

/**
 * The print edge as Pacdora draws it: the cut round the printed board (without a glue flap that carries no print) moved
 * out by `bleed`, the way a path stroker does it. An outside corner keeps its point up to a mitre limit of 4, an inside
 * one goes through the corner itself, a round becomes a few quadratic curves up to a quarter of a millimetre off the true
 * one, and what all of that covers is one outline: parts nearer than two bleeds run together.
 *
 * `outline` is a path or a drawing's own closed run, either way round. It may cross itself, as a lock flap wider than its wall does; the faces
 * between the creases must not be used instead, as a crease then runs outside the board.
 *
 * The geometry's own `offset` cuts a corner off from a mitre of 2: the 45 degree lock hooks of 11208301 then lose the
 * point Pacdora prints. Read at twelve sizes from 25 x 150 to 1000 x 150 mm on 30 December 2026.
 *
 * `exact`: the rounds of a drawing's own run are moved in the stroker's own single precision (strokedArc.ts), which decides how a quarter round
 * is split. Only for a run that goes the way Pacdora's own path does, from the same points: 150440, 10201801 and 128024 so far.
 *
 * `roomy`: the outline counts as not crossing itself as long as its area is right to a thousandth of a millimetre along its whole length. The points are
 * rounded to that, so on a long outline (184130's case, 2.8 m round) the plain hundredth took it for a crossing one and drew the same edge the long way.
 *
 * `finer`: where two print lines run together at a hair's angle, a thousandth of a millimetre moves their meeting point a hundred times as far. But bands
 * that only just touch are joined by that same rounding, as on Pacdora's page, so the caller has to see that the finer edge keeps its shape (10201801).
 */
export function printEdge(outline: string | RunPiece[], bleed: number, exact = false, roomy = false, finer = false): Pt[][] {
    if (bleed <= 0) return [];
    const union = finer ? fineUnion : plainUnion;
    const run = typeof outline === 'string' ? parts(outline) : fromRun(outline);
    /** A part moved to one side by the bleed: 1 is the right of its run, the outside of a plain outline. */
    const side = (part: Part, to: 1 | -1): Pt[] => {
        if (part.line) return [part.at(0), part.at(1)].map(({ p, d }) => ({ x: p.x + d.y * bleed * to, y: p.y - d.x * bleed * to }));
        const quads = exact && part.round ? strokedArc(part.round, bleed, to, part.piece) : movedCurve(part.at, -bleed * to);
        return quads.flatMap((quad, i) => Array.from({ length: CURVE_POINTS + (i ? 0 : 1) }, (_, k) => quadAt(quad, (k + (i ? 1 : 0)) / CURVE_POINTS)));
    };
    const right = run.map((part) => side(part, 1)), left = run.map((part) => side(part, -1));
    const board = run.flatMap((part) => (part.line ? [part.from] : Array.from({ length: CURVE_POINTS }, (_, k) => part.at(k / CURVE_POINTS).p)));
    /** Where two moved lines beside a corner meet, unless the corner is too sharp for its point. */
    const tip = (i: number, stop: Pt, start: Pt): Pt[] => {
        const d = run[i].at(1).d, e = run[(i + 1) % run.length].at(0).d, turn = d.x * e.y - d.y * e.x;
        if (Math.abs(turn) < 1e-9 || Math.sqrt(2 / (1 + d.x * e.x + d.y * e.y)) > MITRE_LIMIT) return [];
        const u = ((start.x - stop.x) * e.y - (start.y - stop.y) * e.x) / turn;
        return [{ x: stop.x + d.x * u, y: stop.y + d.y * u }];
    };
    const turns = run.map((part, i) => { const d = part.at(1).d, e = run[(i + 1) % run.length].at(0).d; return d.x * e.y - d.y * e.x; });
    const last = (points: Pt[]) => points[points.length - 1];
    let covered = union([board]);
    const slack = roomy ? Math.max(0.01, board.reduce((sum, p, i) => sum + Math.hypot(p.x - board[(i + 1) % board.length].x, p.y - board[(i + 1) % board.length].y), 0) / 1000) : 0.01;
    if (covered.length === 1 && Math.abs(signedArea(covered[0]) - Math.abs(signedArea(board))) < slack) {
        // An outline that does not cross itself: its outer side alone, an inside corner through the corner itself.
        const way = signedArea(board) > 0 ? 1 : -1, outer = way > 0 ? right : left;
        covered = union([outer.flatMap((points, i) => [...points, ...(turns[i] * way < 0 ? [run[i].to] : tip(i, last(points), outer[(i + 1) % run.length][0]))])]);
        return covered.filter((p) => p.length > 2 && signedArea(p) > 0);
    }
    const pieces = run.flatMap((part, i): Pt[][] => {
        const n = (i + 1) % run.length, d = part.at(1).d, e = run[n].at(0).d;
        const band = [...right[i], ...[...left[i]].reverse()];
        const turn = turns[i];
        const near = (p: Pt, along: Pt, by: number): Pt => ({ x: p.x + along.x * by, y: p.y + along.y * by });
        // Every joint lies a hair over the two bands it joins: rounding would leave a slit between edges that only touch.
        const joint = (stop: Pt, start: Pt, point: Pt[] = []) => [near(part.to, d, -SEAM), near(stop, d, -SEAM), stop, ...point, start, near(start, e, SEAM), near(part.to, e, SEAM)];
        if (Math.abs(turn) < 1e-9) return [band, joint(last(right[i]), right[n][0]), joint(last(left[i]), left[n][0])];
        // The corner's outside is on the side the run turns away from.
        const [stop, start] = turn > 0 ? [last(right[i]), right[n][0]] : [last(left[i]), left[n][0]];
        return [band, joint(stop, start, tip(i, stop, start))];
    });
    // A few at a time: Clipper can stall on many overlapping pieces at once.
    for (let i = 0; i < pieces.length; i += 8) covered = union([...covered, ...pieces.slice(i, i + 8)]);
    // A gap closed all round, such as the corner under a glue tab at 300 x 250 x 151, gets no line of its own.
    return covered.filter((p) => p.length > 2 && signedArea(p) > 0);
}
