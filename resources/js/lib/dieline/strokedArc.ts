import type { Pt } from '@/types/design';

/**
 * One round of an outline, moved to its side by the bleed exactly as Pacdora's path stroker does it: in single precision, number for number.
 *
 * The stroker answers with one quadratic curve or halves the round and tries again. A quarter round stands right on one of its tests ("sharper
 * than a right angle"), so there the rounding of the 24 bit numbers decides: on 150440 the right ear came out as one curve and the left one as
 * three on the same sheet (600 x 300 x 100, B 3 mm, R1 2; read as drawn on 30 December 2026). Double precision cannot tell the two apart.
 */
export type StrokedArc = { a: Pt; b: Pt; rx: number; ry: number; from: number; to: number };
type Quad = [Pt, Pt, Pt];
type Conic = { p: [Pt, Pt, Pt]; w: number };

const f = Math.fround;
const PI = f(Math.PI);
const TOLERANCE = 0.25;
const MAX_DEPTH = 33;
const sub = (a: Pt, b: Pt): Pt => ({ x: f(a.x - b.x), y: f(a.y - b.y) });
const dot = (a: Pt, b: Pt) => f(f(a.x * b.x) + f(a.y * b.y));
const cross = (a: Pt, b: Pt) => f(f(a.x * b.y) - f(a.y * b.x));
const withLength = (v: Pt, length: number): Pt | null => {
    const scale = length / Math.sqrt(v.x * v.x + v.y * v.y), out = { x: f(v.x * scale), y: f(v.y * scale) };
    return Number.isFinite(scale) && (out.x !== 0 || out.y !== 0) ? out : null;
};

/** The round as conics of a third of a turn at most, the way a path takes an SVG arc. */
function conics({ a, b, rx: rx0, ry: ry0, from, to }: StrokedArc): Conic[] {
    const [p0, p1] = [{ x: f(a.x), y: f(a.y) }, { x: f(b.x), y: f(b.y) }], clockwise = to > from, large = Math.abs(to - from) > 180 + 1e-9;
    let [rx, ry] = [f(rx0), f(ry0)];
    const half = { x: f(f(p0.x - p1.x) * 0.5), y: f(f(p0.y - p1.y) * 0.5) };
    const reach = f(f(f(half.x * half.x) / f(rx * rx)) + f(f(half.y * half.y) / f(ry * ry)));
    if (reach > 1) { rx = f(rx * f(Math.sqrt(reach))); ry = f(ry * f(Math.sqrt(reach))); }
    const [sx, sy] = [f(1 / rx), f(1 / ry)];
    const [u0, u1] = [p0, p1].map((p) => ({ x: f(p.x * sx), y: f(p.y * sy) }));
    const d = sub(u1, u0);
    let scale = f(Math.sqrt(Math.max(f(f(1 / dot(d, d)) - 0.25), 0)));
    if (!clockwise !== large) scale = -scale;
    const c = { x: f(f(f(u0.x + u1.x) * 0.5) - f(d.y * scale)), y: f(f(f(u0.y + u1.y) * 0.5) + f(d.x * scale)) };
    const [v0, v1] = [sub(u0, c), sub(u1, c)];
    const start = f(Math.atan2(v0.y, v0.x));
    let turn = f(f(Math.atan2(v1.y, v1.x)) - start);
    if (turn < 0 && clockwise) turn = f(turn + f(PI * 2));
    else if (turn > 0 && !clockwise) turn = f(turn - f(PI * 2));
    const count = Math.max(1, Math.ceil(Math.abs(f(turn / f(f(2 * PI) / 3))))), width = f(turn / count), t = f(Math.tan(f(0.5 * width)));
    const w = f(Math.sqrt(f(0.5 + f(f(Math.cos(width)) * 0.5))));
    const whole = Math.abs(f(f(PI / 2) - Math.abs(width))) <= 1 / 4096 && [rx, ry, p1.x, p1.y].every(Number.isInteger);
    const snap = (v: number) => (Math.abs(v) <= 1 / 4096 ? 0 : f(v)), map = (p: Pt): Pt => {
        const at = { x: f(p.x * rx), y: f(p.y * ry) };
        return whole ? { x: Math.floor(at.x + 0.5), y: Math.floor(at.y + 0.5) } : at;
    };
    const out: Conic[] = [];
    let angle = start, last = p0;
    for (let i = 0; i < count; i++) {
        angle = f(angle + width);
        const [sin, cos] = [snap(Math.sin(angle)), snap(Math.cos(angle))];
        const end = { x: f(cos + c.x), y: f(sin + c.y) }, control = { x: f(end.x + f(t * sin)), y: f(end.y + f(-t * cos)) };
        const next = i === count - 1 ? p1 : map(end);
        out.push({ p: [last, map(control), next], w });
        last = next;
    }
    return out;
}

/** A conic's point and direction at `t`. */
function at({ p: [p0, p1, p2], w }: Conic, t: number): { p: Pt; d: Pt } {
    const poly = (A: number, B: number, C: number) => f(f(f(f(A * t) + B) * t) + C);
    const dB = f(f(w - 1) * 2), under = poly(f(0 - dB), dB, 1);
    const point = (a: number, b: number, c: number) => {
        const bw = f(b * w);
        return f(poly(f(f(c - f(bw * 2)) + a), f(f(bw - a) * 2), a) / under);
    };
    const slope = (a: number, b: number, c: number) => {
        const [ca, C] = [f(c - a), f(w * f(b - a))];
        return poly(f(f(w * ca) - ca), f(f(ca - C) - C), C);
    };
    return { p: { x: point(p0.x, p1.x, p2.x), y: point(p0.y, p1.y, p2.y) }, d: { x: slope(p0.x, p1.x, p2.x), y: slope(p0.y, p1.y, p2.y) } };
}

/**
 * `side` 1 is the left of the run on paper with y down, the outside of an outline that goes clockwise on screen; -1 the other side. `piece` asks for one of the
 * parts of a third of a turn at most that a longer round is split into.
 */
export function strokedArc(arc: StrokedArc, bleed: number, side: 1 | -1, piece?: number): Quad[] {
    const radius = f(bleed), out: Quad[] = [];
    const quadAt = ([a, b, c]: Quad, t: number): Pt => {
        const one = (p: number, q: number, r: number) => f(f(f(f(f(f(r - f(q * 2)) + p)) * t) + f(f(q - p) * 2)) * t + p);
        return { x: one(a.x, b.x, c.x), y: one(a.y, b.y, c.y) };
    };
    const within = (p: Pt, q: Pt, limit: number) => { const d = sub(p, q); return dot(d, d) <= f(limit * limit); };
    const all = conics(arc);
    for (const conic of piece === undefined ? all : all.slice(piece, piece + 1)) {
        const ray = (t: number) => {
            const { p, d } = at(conic, t), dir = withLength(d, radius) ?? { x: radius, y: 0 };
            const on = { x: f(p.x + side * dir.y), y: f(p.y - side * dir.x) };
            return { p, on, dir };
        };
        const sharp = ([a, b, c]: Quad) => {
            let [small, big] = [sub(b, a), sub(b, c)], [smallest, biggest] = [dot(small, small), dot(big, big)];
            if (smallest > biggest) { [small, big] = [big, small]; [smallest, biggest] = [biggest, smallest]; }
            const same = withLength(small, biggest);
            return !!same && dot(same, big) > 0;
        };
        const build = (t0: number, t1: number, depth: number) => {
            const [start, end] = [ray(t0), ray(t1)], middle = f(f(t0 + t1) * 0.5);
            const split = () => { build(t0, middle, depth + 1); build(middle, t1, depth + 1); };
            const straight = () => { out.push([start.on, { x: (start.on.x + end.on.x) / 2, y: (start.on.y + end.on.y) / 2 }, end.on]); };
            const [along, back, apart] = [start.dir, end.dir, sub(start.on, end.on)];
            const denom = cross(along, back);
            if (denom === 0 || depth > MAX_DEPTH) return straight();
            const [numerA, numerB] = [cross(back, apart), cross(along, apart)];
            if (numerA >= 0 === numerB >= 0) {
                const off = (p: Pt, a: Pt, dxy: Pt) => {
                    const b = { x: f(a.x + dxy.x), y: f(a.y + dxy.y) }, ab = sub(p, a), u = f(dot(dxy, ab) / dot(dxy, dxy));
                    const near = u >= 0 && u <= 1 ? { x: f(f(a.x * f(1 - u)) + f(b.x * u)), y: f(f(a.y * f(1 - u)) + f(b.y * u)) } : a, d = sub(near, p);
                    return dot(d, d);
                };
                return Math.max(off(start.on, end.on, back), off(end.on, start.on, along)) <= TOLERANCE * TOLERANCE ? straight() : split();
            }
            const k = f(numerA / denom);
            const quad: Quad = [start.on, { x: f(start.on.x + f(along.x * k)), y: f(start.on.y + f(along.y * k)) }, end.on];
            const mid = ray(middle), keep = () => (sharp(quad) ? split() : void out.push(quad));
            if (within(mid.on, quadAt(quad, 0.5), TOLERANCE)) return keep();
            const [xs, ys] = [quad.map((p) => p.x), quad.map((p) => p.y)];
            if (mid.on.x + TOLERANCE < Math.min(...xs) || mid.on.x - TOLERANCE > Math.max(...xs) || mid.on.y + TOLERANCE < Math.min(...ys) || mid.on.y - TOLERANCE > Math.max(...ys)) return split();
            // Where the ray from the round through its moved point meets the curve.
            const vec = sub(mid.p, mid.on), r = quad.map((p) => f(f(f(p.y - mid.on.y) * vec.x) - f(f(p.x - mid.on.x) * vec.y)));
            const A = f(r[2] + f(r[0] - f(2 * r[1]))), B = f(2 * f(r[1] - r[0])), C = r[0], disc = B * B - 4 * A * C;
            const roots = (A === 0 ? [-C / B] : disc < 0 ? [] : [(-B + Math.sqrt(disc)) / (2 * A), (-B - Math.sqrt(disc)) / (2 * A)]).map(f).filter((u) => u > 0 && u < 1);
            if (roots.length !== 1 && !(roots.length === 2 && roots[0] === roots[1])) return split();
            return within(mid.on, quadAt(quad, roots[0]), f(TOLERANCE * f(1 - f(Math.abs(f(roots[0] - 0.5)) * 2)))) ? keep() : split();
        };
        build(0, 1, 0);
    }
    return out;
}
