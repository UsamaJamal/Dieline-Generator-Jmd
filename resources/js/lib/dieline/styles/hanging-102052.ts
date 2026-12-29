import { offset, polygonsToPath } from '../geometry';
import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';

/** Safe line: each printed panel shrunk by SAFE_MM (3), as buildDielineResult does for
 *  standard boxes (result.ts SAFE_MM). Hard/grey board is cut, not printed: no safe zone.
 *  These generators hand-build their result, so safePath was '' and the editor's safe-line
 *  toggle drew nothing. Pacdora DXF has no safe layer; this is the editor's own margin. */
function safePathFor(panels: Panel[]): string {
    const board = (p: Panel) => /hard|greyboard|-board/.test(p.part ?? p.id);
    const printed = panels.filter((p) => !board(p));
    return polygonsToPath(offset((printed.length ? printed : panels).map((p) => p.polygon), -3));
}

/**
 * Pacdora 102052 "Hanging flip-top window box" (single-piece folding carton).
 * No Details/Flap Details tab on Pacdora.
 *
 * Default L180 x W50 x H120, t0.5 is reproduced point-for-point from
 * Sarim's .ai (sha256 f7abeea3...a1a1e): cut 676.5 x 220.5, bleed
 * 682.5 x 226.5, cut 83L+47C/12 subpaths, 18 creases, bleed 46L+14C.
 *
 * Measured rules (temporary Pacdora .ai exports, deleted after measuring;
 * default/N/F/E/B/C flutes and L120/L260/W100/H80/H180, C at L260/H180):
 * columns glue | front L | side W | back L | side2 W+2t | lid L-t | tongue.
 * Glue tiers by L/W from range sweep (13/16/19/25/30/45 + W stock),
 * slant 0.268*glue. Tongue 20 wide on paper/flute to B t3, 26 at
 * C/BE t4 (step somewhere in (3,4]; coded t>3), height min(30,round(H/3)).
 * Rows: offset = max(10,min(25,H/10),L/8-25); front tab height
 * clamp(H/10,10,25); body top = offset+W; front crease = bodyTop-t;
 * body bottom = bodyTop+H-t; bottom depth sweep-fitted
 * (39/51.75/60/72/105 at W50/69.5/80/100/150). Euro tab/slot and
 * front slot have small-L tiers (45/30/45 to L147, then proportional);
 * dust top width capped max(41,L/2+1). Range sweep 2026-12-24:
 * overall + crease exact at every valid size; cut residuals in fixture.
 * Window floor(2L/3) x floor(2H/3) centred on front, radius fitted
 * round(winH/20) (3/4/6 at H80/120/180). Front slot straight 0.375L,
 * radius 1.5 on paper (h3), 2.5t on flute (h=5t, w=0.375L+5t), centre
 * offset+W/2-0.5t; this slot is the thick-flute handle (front flap).
 * Front tab base 40, tick length t. Euro tab 0.375L wide, back flap
 * depth min(W/2,60) from body row, height max(24,0.125L) fitted; euro slot 0.25L x 6, bump
 * r5; thumb notch r5 at front crease. Dust top depth min(W,L/3) (V-notch
 * when depth<W, W100), top width W-8-2t to t1.5 then W-10-2t.
 * Bottom inner notch width L-W at bodyBottom+W/2; back straight L-W-8.5.
 * Bleed 3 paper, 5 at t>=0.8 (corrugated; generator has no material id,
 * so custom paper at t0.8 is ambiguous and gets 5).
 * Inner/outer sizes: piecewise-linear through Pacdora Info readings at
 * t=0.5/1/1.2/1.5/3/4 (exact at those, fitted between, not claimed exact
 * at every thickness).
 */

const f = (v: number) => Math.round(v * 1000) / 1000;
const pt = (x: number, y: number): Pt => ({ x: f(x), y: f(y) });
const M = (x: number, y: number) => `M${f(x)} ${f(y)}`;
const L = (x: number, y: number) => `L${f(x)} ${f(y)}`;
const C = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) =>
    `C${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)} ${f(x)} ${f(y)}`;
const line = (x1: number, y1: number, x2: number, y2: number) => M(x1, y1) + L(x2, y2);

// Pacdora Info offsets by thickness: [t, innerL, innerH, outerL, outerW, outerH]
// (inner W offset = inner L offset in every reading).
const SIZE_POINTS: [number, number, number, number, number, number][] = [
    [0.5, -0.6, -1.6, 0.4, 1.4, 0.9],
    [1, -1, -3, 1, 3, 2],
    [1.2, -1, -3.4, 1.4, 3.8, 2.6],
    [1.5, -2, -5, 1, 4, 2.5],
    [3, -4, -10, 2, 8, 5],
    [4, -5, -13, 3, 11, 7],
];
function sizeOffsets(t: number) {
    const p = SIZE_POINTS;
    if (t <= p[0][0]) {
        const k = t / p[0][0];
        return p[0].slice(1).map((v) => v * k);
    }
    for (let i = 1; i < p.length; i++) {
        if (t <= p[i][0]) {
            const k = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
            return p[i].slice(1).map((v, j) => p[i - 1][j + 1] + k * (v - p[i - 1][j + 1]));
        }
    }
    const a = p[p.length - 2], b = p[p.length - 1];
    return b.slice(1).map((v, j) => v + (t - b[0]) * (v - a[j + 1]) / (b[0] - a[0]));
}

// Piecewise-linear through measured Pacdora thicknesses (exact at each).
function lerpT(t: number, pts: [number, number[]][]): number[] {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
        if (t <= pts[i][0]) {
            const u = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
            return pts[i][1].map((v, j) => pts[i - 1][1][j] + u * (v - pts[i - 1][1][j]));
        }
    }
    return pts[pts.length - 1][1];
}

// Generic bleed: true offset of the cut contour via a signed-distance
// field + marching squares (landmark bleed templates only scale at the
// measured default size; vertex-miter offsets collapse onto the cut at
// tab reliefs/notches narrower than 2x bleed and bridge them with long
// diagonals, e.g. 280x50). The distance-field contour stays parallel to
// the cut everywhere, bridges narrow notches at bleed distance, never
// self-intersects or crosses the cut, bounds overall +/- bleed.
type XY = [number, number];
// Flattened contour points plus, per edge i (pts[i] -> pts[i+1]),
// whether that edge is a true straight cut segment (not a cubic piece).
function flattenContour(path: string): { pts: XY[]; straight: boolean[] } {
    const toks = path.match(/[MLCZ]|-?\d*\.?\d+/g) ?? [];
    const pts: XY[] = [];
    const straight: boolean[] = [];
    let i = 0;
    let cur: XY = [0, 0];
    while (i < toks.length) {
        const c = toks[i++];
        if (c === 'Z') break;
        if (c === 'M' || c === 'L') {
            cur = [Number(toks[i++]), Number(toks[i++])];
            if (pts.length) straight.push(true);
            pts.push(cur);
        } else if (c === 'C') {
            const p0 = cur;
            const p1: XY = [Number(toks[i++]), Number(toks[i++])];
            const p2: XY = [Number(toks[i++]), Number(toks[i++])];
            const p3: XY = [Number(toks[i++]), Number(toks[i++])];
            for (let k = 1; k <= 8; k++) {
                const u = k / 8, v = 1 - u;
                straight.push(false);
                pts.push([
                    v ** 3 * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0],
                    v ** 3 * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1],
                ]);
            }
            cur = p3;
        }
    }
    // Drop a closing point that repeats the start (its incoming edge
    // flag becomes the closing edge), else the Z edge is straight.
    if (pts.length > 1
        && Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) <= 0.01) {
        pts.pop();
    } else {
        straight.push(true);
    }
    const keptPts: XY[] = [pts[0]];
    const keptStraight: boolean[] = [];
    for (let j = 1; j < pts.length; j++) {
        if (Math.hypot(pts[j][0] - keptPts[keptPts.length - 1][0],
            pts[j][1] - keptPts[keptPts.length - 1][1]) > 0.01) {
            keptStraight.push(straight[j - 1]);
            keptPts.push(pts[j]);
        }
    }
    keptStraight.push(straight[straight.length - 1]);
    return { pts: keptPts, straight: keptStraight };
}
// Smooth a closed bleed polygon (marching-squares / miter-offset output,
// all straight segments) into straight runs + true cubic arcs: circular
// lines must not render as straight-segment polygons. A vertex is a
// curve vertex when the direction turns gradually there (2-38deg, both
// neighbouring edges short and comparable); maximal chains of such
// edges are refitted with cubic Hermite segments whose end tangents
// follow the adjoining straight run (or the bisector at a split),
// subdivided until every original vertex lies within 0.02mm of the
// cubic. Sharp corners (>=38deg: concave joins, steps) and straight
// runs (incl. short flats between arcs, whose neighbours are much
// shorter arc chords) stay exact L segments, so extents are preserved.
function smoothBleedPolygon(input: XY[]): string {
    const tol = 0.02;
    let pts = input.filter((p, i) => {
        const a = input[(i + input.length - 1) % input.length];
        const b = input[(i + 1) % input.length];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l > 0.01;
    });
    if (pts.length < 3) pts = input;
    const n = pts.length;
    const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
    const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
    const mul = (a: XY, s: number): XY => [a[0] * s, a[1] * s];
    const vlen = (a: XY) => Math.hypot(a[0], a[1]);
    const norm = (a: XY): XY => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l]; };
    const edges = pts.map((p, i) => {
        const d = sub(pts[(i + 1) % n], p);
        return { len: vlen(d), dir: norm(d) };
    });
    const turn = pts.map((_, i) => {
        const a = edges[(i + n - 1) % n].dir, b = edges[i].dir;
        return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    });
    const DEG = Math.PI / 180;
    const curveVertex = pts.map((_, i) => {
        const a = edges[(i + n - 1) % n], b = edges[i];
        return Math.abs(turn[i]) > 2 * DEG && Math.abs(turn[i]) < 38 * DEG
            && a.len <= 18 && b.len <= 18
            && Math.max(a.len, b.len) / Math.max(0.01, Math.min(a.len, b.len)) < 6;
    });
    // A curve edge also needs gradual turns at both ends (a short
    // straight run beside a diagonal cut edge ends in a sharp turn)
    // and must not be a straight run between arcs (tongue tip, flats:
    // much longer than the arc chords either side).
    const curveEdge = edges.map((e, i) =>
        e.len <= 18 && (curveVertex[i] || curveVertex[(i + 1) % n])
        && Math.abs(turn[i]) < 38 * DEG && Math.abs(turn[(i + 1) % n]) < 38 * DEG
        && !(e.len >= 2.5 && e.len > 3 * edges[(i + n - 1) % n].len
            && e.len > 3 * edges[(i + 1) % n].len));
    const protectedStraight = edges.map((e, i) => e.len >= 6 && !curveEdge[i]);
    const tangentAt = (vi: number, side: 'start' | 'end'): XY => {
        const prev = edges[(vi + n - 1) % n], next = edges[vi];
        if (side === 'start' && protectedStraight[(vi + n - 1) % n]) return prev.dir;
        if (side === 'end' && protectedStraight[vi]) return next.dir;
        if (Math.abs(turn[vi]) < 38 * DEG && (prev.len <= 18 || next.len <= 18))
            return norm(add(prev.dir, next.dir));
        return side === 'start' ? next.dir : prev.dir;
    };
    const distPtSeg = (p: XY, a: XY, b: XY): number => {
        const d = sub(b, a), l2 = d[0] * d[0] + d[1] * d[1];
        let t = l2 ? ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2 : 0;
        t = Math.max(0, Math.min(1, t));
        return vlen(sub(p, add(a, mul(d, t))));
    };
    const segs: string[] = [];
    const emitL = (p: XY) => segs.push(`L${f(p[0])} ${f(p[1])}`);
    const fit = (chain: XY[], t0: XY, t1: XY): void => {
        const k = chain.length - 1, p0 = chain[0], pk = chain[k];
        if (k === 1) {
            if (vlen(sub(pk, p0)) < 1.2) { emitL(pk); return; }
            const d = norm(sub(pk, p0));
            const cr0 = d[0] * t0[1] - d[1] * t0[0];
            const cr1 = d[0] * t1[1] - d[1] * t1[0];
            // Straight if tangents align with the chord, or if both
            // lie on the same side of it (concave-corner transition,
            // not an arc: a cubic there dips inside the offset line).
            if ((Math.abs(cr0) < 0.02 && Math.abs(cr1) < 0.02)
                || (cr0 * cr1 > 0 && Math.max(Math.abs(cr0), Math.abs(cr1)) > 0.05)) {
                emitL(pk); return;
            }
        }
        const chord = vlen(sub(pk, p0));
        const theta = Math.acos(Math.max(-1, Math.min(1, t0[0] * t1[0] + t0[1] * t1[1])));
        // Control distance of the cubic arc approximation for turn theta.
        const ratio = theta < 0.01 ? 1 / 3
            : (2 / 3) * Math.tan(theta / 4) / Math.sin(theta / 2);
        const d = Math.min(chord * 0.6, Math.max(chord / 6, chord * ratio));
        const c1 = add(p0, mul(t0, d)), c2 = sub(pk, mul(t1, d));
        const samples: XY[] = [];
        for (let j = 0; j <= 32; j++) {
            const u = j / 32, v = 1 - u;
            samples.push([
                v ** 3 * p0[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u ** 3 * pk[0],
                v ** 3 * p0[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u ** 3 * pk[1],
            ]);
        }
        // Vertex deviation (cubic cutting inside the chain) must be
        // small; sample deviation from the chords may reach the arc
        // sagitta, which is the true curve bulging past its chords.
        let devV = 0, worstV = 1, devS = 0, worstS = 0;
        samples.forEach((s, si) => {
            let bd = Infinity;
            for (let j = 0; j < k; j++) bd = Math.min(bd, distPtSeg(s, chain[j], chain[j + 1]));
            if (bd > devS) { devS = bd; worstS = si; }
        });
        for (let j = 1; j < k; j++) {
            let bd = Infinity;
            for (let s = 0; s < 32; s++) bd = Math.min(bd, distPtSeg(chain[j], samples[s], samples[s + 1]));
            if (bd > devV) { devV = bd; worstV = j; }
        }
        const xs = chain.map((p) => p[0]), ys = chain.map((p) => p[1]);
        const over = Math.max(
            Math.min(...xs) - Math.min(...samples.map((s) => s[0])),
            Math.max(...samples.map((s) => s[0])) - Math.max(...xs),
            Math.min(...ys) - Math.min(...samples.map((s) => s[1])),
            Math.max(...samples.map((s) => s[1])) - Math.max(...ys));
        const sagitta = chord / 2 * Math.tan(theta / 4);
        if (k === 1 && (over > 0.03 || theta > 60 * DEG)) { emitL(pk); return; }
        if ((devV <= tol && devS <= tol + 1.15 * sagitta && over <= 0.03) || k === 1) {
            segs.push(`C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(pk[0])} ${f(pk[1])}`);
            return;
        }
        const m = devV > tol
            ? Math.max(1, Math.min(k - 1, worstV))
            : Math.max(1, Math.min(k - 1, Math.round(worstS / 32 * k)));
        const dPrev = sub(chain[m], chain[m - 1]);
        const dNext = sub(chain[m + 1], chain[m]);
        // At a straight/arc junction the tangent is the straight run,
        // not the bisector of straight edge and arc chord.
        const tm = vlen(dPrev) > 3 * vlen(dNext) ? norm(dPrev)
            : vlen(dNext) > 3 * vlen(dPrev) ? norm(dNext)
            : norm(add(norm(dPrev), norm(dNext)));
        fit(chain.slice(0, m + 1), t0, tm);
        fit(chain.slice(m), tm, t1);
    };
    let start = curveEdge.findIndex((c) => !c);
    if (start < 0) start = 0;
    const order = Array.from({ length: n }, (_, k) => (start + k) % n);
    let idx = 0;
    while (idx < n) {
        if (!curveEdge[order[idx]]) { emitL(pts[(order[idx] + 1) % n]); idx++; continue; }
        const chainEdges: number[] = [];
        while (idx < n && curveEdge[order[idx]]) chainEdges.push(order[idx++]);
        const chain: XY[] = [pts[chainEdges[0]],
            ...chainEdges.map((e) => pts[(e + 1) % n])];
        fit(chain, tangentAt(chainEdges[0], 'start'),
            tangentAt((chainEdges[chainEdges.length - 1] + 1) % n, 'end'));
    }
    return `M${f(pts[start][0])} ${f(pts[start][1])}` + segs.join('') + 'Z';
}

function offsetBleedPath(contour: string, b: number, width: number, height: number): string {
    const { pts: cut, straight: cutStraight } = flattenContour(contour);
    const cell = 0.4;
    const x0 = -b - cell / 2, y0 = -b - cell / 2;
    const nx = Math.ceil((width + 2 * b + 2 * cell) / cell) + 1;
    const ny = Math.ceil((height + 2 * b + 2 * cell) / cell) + 1;
    const dist = new Float32Array(nx * ny).fill(1e6);
    // Stamp distance-to-segment around every cut edge (only the band
    // within bleed+2 cells of the cut can contain the offset contour).
    const reach = b + 2 * cell;
    for (let e = 0; e < cut.length; e++) {
        const a = cut[e], c = cut[(e + 1) % cut.length];
        const dx = c[0] - a[0], dy = c[1] - a[1];
        const len2 = dx * dx + dy * dy;
        const ix0 = Math.max(0, Math.floor((Math.min(a[0], c[0]) - reach - x0) / cell));
        const ix1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], c[0]) + reach - x0) / cell));
        const iy0 = Math.max(0, Math.floor((Math.min(a[1], c[1]) - reach - y0) / cell));
        const iy1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], c[1]) + reach - y0) / cell));
        for (let iy = iy0; iy <= iy1; iy++) {
            const py = y0 + iy * cell;
            for (let ix = ix0; ix <= ix1; ix++) {
                const px = x0 + ix * cell;
                let t = len2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / len2 : 0;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                const d = Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
                const k = iy * nx + ix;
                if (d < dist[k]) dist[k] = d;
            }
        }
    }
    // Sign: negative inside the cut (scanline fill per grid row).
    const signed = new Float32Array(nx * ny);
    for (let iy = 0; iy < ny; iy++) {
        const py = y0 + iy * cell;
        const hits: number[] = [];
        for (let e = 0; e < cut.length; e++) {
            const a = cut[e], c = cut[(e + 1) % cut.length];
            if ((a[1] > py) !== (c[1] > py)) {
                hits.push(a[0] + (py - a[1]) * (c[0] - a[0]) / (c[1] - a[1]));
            }
        }
        hits.sort((p, q) => p - q);
        let h = 0;
        for (let ix = 0; ix < nx; ix++) {
            const px = x0 + ix * cell;
            while (h < hits.length && hits[h] < px) h++;
            const inside = h % 2 === 1;
            const k = iy * nx + ix;
            signed[k] = inside ? -dist[k] : dist[k];
        }
    }
    // Marching squares at level b. Crossings are identified by grid
    // edge (not coordinates) so nearby parallel branches at notch
    // mouths never merge into shortcut diagonals.
    const nodes: XY[] = [];
    const nodeCache = new Map<string, number>();
    const crossing = (kind: string, ix: number, iy: number, p: XY, q: XY, vp: number, vq: number): number => {
        const k = `${kind}${ix},${iy}`;
        let id = nodeCache.get(k);
        if (id === undefined) {
            const t = (b - vp) / (vq - vp);
            id = nodes.length;
            nodes.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
            nodeCache.set(k, id);
        }
        return id;
    };
    const edges: [number, number][] = [];
    for (let iy = 0; iy < ny - 1; iy++) {
        for (let ix = 0; ix < nx - 1; ix++) {
            const v00 = signed[iy * nx + ix], v10 = signed[iy * nx + ix + 1];
            const v01 = signed[(iy + 1) * nx + ix], v11 = signed[(iy + 1) * nx + ix + 1];
            const px = x0 + ix * cell, py = y0 + iy * cell;
            const ids: number[] = [];
            if ((v00 < b) !== (v10 < b)) ids.push(crossing('h', ix, iy, [px, py], [px + cell, py], v00, v10));
            if ((v10 < b) !== (v11 < b)) ids.push(crossing('v', ix + 1, iy, [px + cell, py], [px + cell, py + cell], v10, v11));
            if ((v01 < b) !== (v11 < b)) ids.push(crossing('h', ix, iy + 1, [px, py + cell], [px + cell, py + cell], v01, v11));
            if ((v00 < b) !== (v01 < b)) ids.push(crossing('v', ix, iy, [px, py], [px, py + cell], v00, v01));
            if (ids.length === 2) edges.push([ids[0], ids[1]]);
            else if (ids.length === 4) { edges.push([ids[0], ids[1]]); edges.push([ids[2], ids[3]]); }
        }
    }
    const adj = new Map<number, number[]>();
    edges.forEach(([a, c], i) => {
        for (const n of [a, c]) {
            if (!adj.has(n)) adj.set(n, []);
            adj.get(n)!.push(i);
        }
    });
    const used = new Set<number>();
    let best: XY[] = [];
    let bestArea = 0;
    for (let s = 0; s < edges.length; s++) {
        if (used.has(s)) continue;
        const loopIdx: number[] = [edges[s][0], edges[s][1]];
        used.add(s);
        for (;;) {
            const tail = loopIdx[loopIdx.length - 1];
            const prevPt = nodes[loopIdx[loopIdx.length - 2]];
            const tailPt = nodes[tail];
            const inAng = Math.atan2(tailPt[1] - prevPt[1], tailPt[0] - prevPt[0]);
            // At saddle nodes (notch mouths) several segments meet; take
            // the sharpest right turn so the loop follows the outer
            // boundary instead of shortcutting across the notch.
            let nextSeg: number | undefined;
            let bestTurn = -Infinity;
            for (const e of adj.get(tail) ?? []) {
                if (used.has(e)) continue;
                const [a, c] = edges[e];
                const other = nodes[a === tail ? c : a];
                let turn = Math.atan2(other[1] - tailPt[1], other[0] - tailPt[0]) - inAng;
                while (turn > Math.PI) turn -= 2 * Math.PI;
                while (turn < -Math.PI) turn += 2 * Math.PI;
                if (turn > bestTurn) { bestTurn = turn; nextSeg = e; }
            }
            if (nextSeg === undefined) break;
            used.add(nextSeg);
            const [a, c] = edges[nextSeg];
            const nxt = a === tail ? c : a;
            if (nxt === loopIdx[0]) break;
            loopIdx.push(nxt);
        }
        const loop = loopIdx.map((i) => nodes[i]);
        const area = Math.abs(loop.reduce((sum, q, k) =>
            sum + q[0] * loop[(k + 1) % loop.length][1]
            - loop[(k + 1) % loop.length][0] * q[1], 0) / 2);
        if (area > bestArea) { bestArea = area; best = loop; }
    }
    // Straighten: marching-squares vertices wobble ~0.1-0.3mm off the
    // true offset line, so bleed runs beside a straight cut edge look
    // bent where the DXF bleed is one straight segment. Snap every
    // vertex governed by a straight cut edge (nearest edge is straight,
    // projection interior, distance ~b) perpendicularly onto that
    // edge's exact offset line; along-track position is kept. Vertices
    // governed by a corner vertex or a curve keep their field position,
    // so true corners/arcs are preserved. Then snap extrema to exact
    // sheet bounds +/- bleed and simplify with Douglas-Peucker (a
    // simultaneous collinear filter deletes whole corner chains and
    // replaces them with diagonals); snapped runs are exactly collinear,
    // so simplification leaves single straight segments.
    const straightened = best.map((p): XY => {
        let bestD = Infinity;
        for (let e = 0; e < cut.length; e++) {
            const a = cut[e], c = cut[(e + 1) % cut.length];
            const dx = c[0] - a[0], dy = c[1] - a[1];
            const len2 = dx * dx + dy * dy;
            let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
            if (d < bestD) bestD = d;
        }
        if (Math.abs(bestD - b) > 0.4) return p;
        // Among straight edges as near as the nearest feature (corner
        // vertices tie between their two edges), pick the offset line
        // the vertex already lies closest to.
        let snap: XY | undefined;
        let snapScore = Infinity;
        for (let e = 0; e < cut.length; e++) {
            if (!cutStraight[e]) continue;
            const a = cut[e], c = cut[(e + 1) % cut.length];
            const dx = c[0] - a[0], dy = c[1] - a[1];
            const len = Math.hypot(dx, dy);
            if (len < 3) continue;
            const ux = dx / len, uy = dy / len;
            const along = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
            const clamped = Math.max(0, Math.min(len, along));
            const dSeg = Math.hypot(p[0] - a[0] - clamped * ux, p[1] - a[1] - clamped * uy);
            if (dSeg > bestD + 0.05) continue;
            const perpSigned = ux * (p[1] - a[1]) - uy * (p[0] - a[0]);
            const perp = Math.abs(perpSigned);
            // Interior projections always snap. A vertex just past an
            // edge end snaps only if it already lies on the offset line
            // (end of a straight run meeting a corner arc), never arc
            // vertices, whose perpendicular distance is visibly < b.
            const interior = along >= 0.2 && along <= len - 0.2;
            if (!interior && (along < -1 || along > len + 1 || Math.abs(perp - b) > 0.06)) continue;
            const score = Math.abs(perp - b);
            if (score < snapScore) {
                snapScore = score;
                const side = Math.sign(perpSigned) || 1;
                snap = [a[0] + along * ux - side * b * uy, a[1] + along * uy + side * b * ux];
            }
        }
        return snap ?? p;
    });
    const snapped = straightened.map((p): XY => [
        Math.abs(p[0] + b) < 0.6 * cell ? -b : Math.abs(p[0] - width - b) < 0.6 * cell ? width + b : p[0],
        Math.abs(p[1] + b) < 0.6 * cell ? -b : Math.abs(p[1] - height - b) < 0.6 * cell ? height + b : p[1],
    ]);
    const dp = (pts: XY[], eps: number): XY[] => {
        if (pts.length < 3) return pts;
        const a = pts[0], c = pts[pts.length - 1];
        const dx = c[0] - a[0], dy = c[1] - a[1];
        const len = Math.hypot(dx, dy) || 1;
        let idx = -1, maxD = 0;
        for (let i = 1; i < pts.length - 1; i++) {
            const d = Math.abs((pts[i][0] - a[0]) * dy - (pts[i][1] - a[1]) * dx) / len;
            if (d > maxD) { maxD = d; idx = i; }
        }
        if (maxD <= eps) return [a, c];
        return [...dp(pts.slice(0, idx + 1), eps).slice(0, -1), ...dp(pts.slice(idx), eps)];
    };
    let far = 0, farD = -1;
    snapped.forEach((p, i) => {
        const d = Math.hypot(p[0] - snapped[0][0], p[1] - snapped[0][1]);
        if (d > farD) { farD = d; far = i; }
    });
    const clean = [
        ...dp(snapped.slice(0, far + 1), 0.08).slice(0, -1),
        ...dp([...snapped.slice(far), snapped[0]], 0.08).slice(0, -1),
    ];
    // Bridge narrow mouths between collinear straight runs. The true
    // distance-field offset dips into a slit narrower than 2b between
    // two cut edges on the same line (front top edge / dust-flap top
    // edge, gap 4.5 at W50: bleed V-dips ~1mm below the straight top
    // bleed line, the visible "break"). Pacdora's bleed bridges such
    // mouths with one straight segment (landmark bleed at default).
    // Remove a dent only when both ends lie on straight runs aligned
    // with the chord, the excursion is toward the interior, shallower
    // than b and narrower than 2.5b, and the chord itself stays at
    // least b from the cut -- so true concave spikes (dust wedge,
    // bottom notch, depth >> b) and convex arcs are untouched.
    const bridgeDents = (input: XY[]): XY[] => {
        let pts = input;
        const areaSign = Math.sign(pts.reduce((sum, q, k) =>
            sum + q[0] * pts[(k + 1) % pts.length][1]
            - pts[(k + 1) % pts.length][0] * q[1], 0)) || 1;
        const distToCut = (p: XY): number => {
            let bd = Infinity;
            for (let e = 0; e < cut.length; e++) {
                const a = cut[e], c = cut[(e + 1) % cut.length];
                const dx = c[0] - a[0], dy = c[1] - a[1];
                const len2 = dx * dx + dy * dy;
                let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                bd = Math.min(bd, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
            }
            return bd;
        };
        for (let guard = 0; guard < 64; guard++) {
            const n = pts.length;
            let removed = false;
            for (let i = 0; i < n && !removed; i++) {
                let arc = 0;
                for (let step = 2; step <= 24 && step < n; step++) {
                    const j = (i + step) % n;
                    const prev = pts[(j - 1 + n) % n];
                    arc += Math.hypot(pts[j][0] - prev[0], pts[j][1] - prev[1]);
                    if (arc > 4 * b) break;
                    const a = pts[i], c = pts[j];
                    const dx = c[0] - a[0], dy = c[1] - a[1];
                    const chord = Math.hypot(dx, dy);
                    if (chord < 0.5 || chord > 2.5 * b) continue;
                    const ux = dx / chord, uy = dy / chord;
                    // Both ends on straight runs aligned with the chord
                    // (judged over >=1.5mm, marching-squares spacing
                    // is ~0.4mm and single steps wobble).
                    const runDir = (from: number, dir: 1 | -1): XY => {
                        let acc = 0, k = from;
                        while (acc < 1.5) {
                            const nxt = (k + dir + n) % n;
                            acc += Math.hypot(pts[nxt][0] - pts[k][0], pts[nxt][1] - pts[k][1]);
                            k = nxt;
                            if (k === from) break;
                        }
                        return dir < 0
                            ? [pts[from][0] - pts[k][0], pts[from][1] - pts[k][1]]
                            : [pts[k][0] - pts[from][0], pts[k][1] - pts[from][1]];
                    };
                    const aligned = (v: XY) => {
                        const vl = Math.hypot(v[0], v[1]);
                        return vl > 0.5 && (v[0] * ux + v[1] * uy) / vl > 0.998;
                    };
                    if (!aligned(runDir(i, -1)) || !aligned(runDir(j, 1))) continue;
                    let depth = 0, dent = true;
                    for (let k = 1; k < step; k++) {
                        const p = pts[(i + k) % n];
                        const dev = (ux * (p[1] - a[1]) - uy * (p[0] - a[0])) * areaSign;
                        if (dev < -0.02) { dent = false; break; }
                        depth = Math.max(depth, dev);
                    }
                    if (!dent || depth < 0.05 || depth > 0.6 * b) continue;
                    let clear = true;
                    for (let k = 0; k <= 8; k++) {
                        if (distToCut([a[0] + dx * k / 8, a[1] + dy * k / 8]) < b - 0.1) {
                            clear = false; break;
                        }
                    }
                    if (!clear) continue;
                    pts = pts.filter((_, idx) => {
                        const rel = (idx - i + n) % n;
                        return rel === 0 || rel >= step;
                    });
                    removed = true;
                    break;
                }
            }
            if (!removed) break;
        }
        return pts;
    };
    const bridged = bridgeDents(clean);
    // Shortcut guard: no long bleed segment may stray far from the cut
    // (a diagonal replacing a straight run, e.g. glue slant to bottom
    // flap corner at W150, sits >>b from the cut at its midpoint).
    // True offset segments stay within ~b (corner miters to 1.45b).
    // If simplification/bridging ever produces one, fall back to the
    // dense snapped contour, which follows the offset everywhere.
    const distToCutPt = (p: XY): number => {
        let bd = Infinity;
        for (let e = 0; e < cut.length; e++) {
            const a = cut[e], c = cut[(e + 1) % cut.length];
            const dx = c[0] - a[0], dy = c[1] - a[1];
            const len2 = dx * dx + dy * dy;
            let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            bd = Math.min(bd, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
        }
        return bd;
    };
    let shortcut = false;
    for (let i = 0; i < bridged.length && !shortcut; i++) {
        const a = bridged[i], c = bridged[(i + 1) % bridged.length];
        if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 15) continue;
        for (let k = 1; k < 8; k++) {
            if (distToCutPt([a[0] + (c[0] - a[0]) * k / 8,
                a[1] + (c[1] - a[1]) * k / 8]) > 1.45 * b) { shortcut = true; break; }
        }
    }
    const finalPts = shortcut
        ? snapped.filter((p, i) => i === 0
            || Math.hypot(p[0] - snapped[i - 1][0], p[1] - snapped[i - 1][1]) > 0.05)
        : bridged;
    return smoothBleedPolygon(finalPts);
}

export function generateDieline(params: BoxParams): DielineResult {
    const unitScale = params.unit === 'in' ? 25.4 : 1;
    const Lw = params.length * unitScale;
    const W = params.width * unitScale;
    const H = params.depth * unitScale;
    const t = (params.thickness ?? 0.5) * unitScale;
    const bleed = t >= 0.8 ? 5 : 3;

    // Columns
    // Glue width tiers by L+W (Pacdora overall widths, 2026-12-24/28
    // sweeps): 13 below ~125 (60x50, 69.5x50), 16 to 250 (180x65,
    // 120x80), 19 to 300 (180x69.5/80/100, 220/240x50), 25 to 350
    // (180x120/150, 200x100, 260/280x50), 35 to 400 (239/240x120,
    // 260x100, 280x110/119), 45 from 400 (280x120/121/150, 360/540x50).
    // Fitted tier boundaries between measured sums, not per-size values.
    const glueSum = Math.ceil(Lw + W);
    const glue = glueSum < 125 ? 13 : glueSum < 250 ? 16 : glueSum < 300 ? 19
        : glueSum < 350 ? 25 : glueSum < 400 ? 35 : 45;
    const tongueW = t > 3 ? 26 : Math.min(20, Math.max(9, Math.round(H / 4) - 2));
    const x0 = 0;
    const x1 = glue;
    const x2 = x1 + Lw;
    const x3 = x2 + W;
    const x4 = x3 + Lw;
    const x5 = x4 + W + 2 * t;
    const x6 = x5 + Lw - t;
    const x7 = x6 + tongueW;
    const fc = x1 + Lw / 2;
    const bc = x3 + Lw / 2;

    // Rows
    const top = Math.max(10, Math.min(25, H / 10), Lw / 8 - 25); // H/10 capped 25 (H360); large L: euro tab top at y0 (L360/540)
    const body = top + W;                       // body top crease row
    const frontCrease = body - t;
    const bot = body + H - t;                   // body bottom crease row
    // Bottom depth = W/2 (to the inner-notch step) + leg below the step.
    // Leg tiers from Pacdora overall heights: 14 at W50, 17 at W65/69.5,
    // 20 at W80, 22 at W100/110, 24 at W119/120/121, 30 at W150
    // (depths 39/49.5/51.75/60/72/77/83.5/84/84.5/105). Large W keeps
    // at least the rounded 0.7W depth. Fitted boundaries between reads.
    const botLeg = W < 60 ? 14 : W < 75 ? 17 : W < 90 ? 20 : W < 115 ? 22 : W < 135 ? 24 : 30;
    const botDepth = Math.max(W / 2 + botLeg, Math.round(0.7 * W * 2) / 2);
    const tot = bot + botDepth;
    const stepY = bot + W / 2;                  // bottom inner-notch line
    const diagY = stepY; // main bottom diagonal foot (measured every t)
    const legInset0 = t < 1.4 ? 0.5 : t < 2.5 ? 1 : t < 3.5 ? 2 : 2.5;
    const sideDiagY = bot + W / 2 - 0.5 + legInset0; // side dust diagonal foot
    const tongueH = Math.min(30, Math.round(H / 3));
    const ty1 = (body + bot) / 2 - tongueH / 2;
    const ty2 = ty1 + tongueH;

    // Shared measured offsets
    const legInset = t < 1.4 ? 0.5 : t < 2.5 ? 1 : t < 3.5 ? 2 : 2.5;
    const ri = lerpT(t, [[0.5,[0.4]],[1.2,[0.4]],[1.5,[0.714]],[3,[1.52]],[4,[1.833]]])[0];
    const short = lerpT(t, [[0.5,[0.2]],[1.2,[0.2]],[1.5,[0.3]],[3,[0.7]],[4,[0.8]]])[0]; // vertical creases end short of bot
    const rBot = 4 + Math.max(0, (W - 50) / 25); // bottom corner radius (4 W50, 6 W100)
    const dustDepth = Math.min(W, Lw / 3);
    // Centre V-notch on dust top edge: present only in thin stock and
    // larger dust flaps (Pacdora 180x100 C t4 straight; cut sweep:
    // absent t>=2.75 and at 90/120x80, present 180x65/80/100 t0.5).
    const dustNotch = dustDepth < W - 0.001 && t <= 2.5 && (W <= 50 || dustDepth >= 60);
    const dustTopY = body - dustDepth;
    const dustTopW = Math.max(5, Math.min(Math.max(41, Lw / 2 + 1), t <= 1.5 ? W - 8 - 2 * t : W - 10 - 2 * t)); // cap L/2+1 (W150/mixed120 cut sweep)
    const dustInset = (W - dustTopW) / 2;
    const s = 3 + t;                            // dust shoulder inset
const ci = lerpT(t, [[0.5,[1.407]],[1,[2.483]],[1.2,[2.962]],[1.5,[3.633]],[2,[4]],[3,[6]],[4,[7]]])[0]; // dust notch width (t2 anchor: custom crease sweep)
    const innerW = Math.max(10, Lw - W - Math.max(0, 2 * legInset - 1));
    const innerL = fc - innerW / 2;
    const innerR = fc + innerW / 2;
    const backStraightW = Math.max(10, innerW - (t >= 0.8 ? 9 : 8.5) - 2 * (rBot - 4));
    const backL = bc - backStraightW / 2;
    const backR = bc + backStraightW / 2;
    const slant = Math.min(0.2679375 * glue, Math.max(0, (H - t) / 2 - 1)); // cap: glue diagonals must not cross at small H / large L+W

    // Dust notch arc (ratios from default .ai, exact there), from column x
    // at body row to x+dir*ci at body row, bulging down ci/2.
    const notchP = lerpT(t, [
        [0.5,[0,0.292,0.195,0.549,0.477,0.627,0.759,0.704,1.058,0.584,1.208,0.334]],
        [1,[0,0.579,0.414,1.076,0.984,1.18,1.554,1.285,2.117,0.967,2.322,0.425]],
        [1.2,[0,0.721,0.529,1.332,1.243,1.435,1.956,1.538,2.637,1.101,2.841,0.41]],
        [1.5,[0,0.928,0.705,1.704,1.629,1.792,2.553,1.88,3.392,1.252,3.567,0.341]],
        [2,[0,1.059,0.83,1.932,1.887,1.985,2.944,2.038,3.855,1.255,3.96,0.206]],
        [3,[0,1.657,1.343,3,3,3,4.657,3,6,1.657,6,0]],
        [4,[0,1.933,1.567,3.5,3.5,3.5,5.433,3.5,7,1.933,7,0]],
    ]);
    const notchArc = (x: number) => [
        C(x + notchP[0], body + notchP[1], x + notchP[2], body + notchP[3], x + notchP[4], body + notchP[5]),
        C(x + notchP[6], body + notchP[7], x + notchP[8], body + notchP[9], x + notchP[10], body + notchP[11]),
        L(x + ci, body),
    ].join('');
    const notchArcR = (x: number) => [
        L(x - notchP[10], body + notchP[11]),
        C(x - notchP[8], body + notchP[9], x - notchP[6], body + notchP[7], x - notchP[4], body + notchP[5]),
        C(x - notchP[2], body + notchP[3], x - notchP[0], body + notchP[1], x, body),
    ].join('');
    // Bottom relief arc at column x, from (x+dir*legInset, bot+reliefY) to (x, bot-short)
    const reliefY = t < 1.4 ? 0.3 : 0.4 * t + 0.1;
    const relP = lerpT(t, [
        [0.5,[0.5,0.192,0.465,0.087,0.4,0.306,-0.126,0.157,-0.2]],
        [1.2,[0.5,0.192,0.465,0.087,0.4,0.306,-0.126,0.157,-0.2]],
        [1.5,[1,0.438,0.897,0.187,0.714,0.526,-0.192,0.269,-0.3]],
        [3,[2,0.823,1.83,0.362,1.52,1.14,-0.444,0.585,-0.7]],
        [4,[2.5,1.07,2.262,0.462,1.833,1.36,-0.51,0.696,-0.8]],
    ]);
    const arcFromLeg = (x: number, dir: 1 | -1) =>
        C(x + dir * relP[0], bot + relP[1], x + dir * relP[2], bot + relP[3], x + dir * relP[4], bot);
    const arcToColumn = (x: number, dir: 1 | -1) =>
        C(x + dir * relP[5], bot + relP[6], x + dir * relP[7], bot + relP[8], x, bot + relP[8]);
    const arcFromColumn = (x: number, dir: 1 | -1) =>
        C(x + dir * relP[7], bot + relP[8], x + dir * relP[5], bot + relP[6], x + dir * relP[4], bot);
    const arcToLeg = (x: number, dir: 1 | -1) =>
        C(x + dir * relP[2], bot + relP[3], x + dir * relP[0], bot + relP[1], x + dir * relP[0], bot + reliefY);

    // Front tab (base 40 at y=top, tip at y0); offsets rel fc/top, measured per t.
    const tabH = Math.min(25, Math.max(10, H / 10)); // front tab height by H (10/12/18/24/25 at H<=97/120/180/240/360)
    const tabScaleY = tabH / 12;
    const tabP2 = lerpT(t, [
        [0.5,[-21.073,-0.537,-21.691,-0.846,-21.835,-1.303,-21.504,-1.91,-16.569,-10.958,-16.19,-11.653,-15.604,-14.813]],
        [1,[-21.448,-1.448,-21.816,-1.816,-21.866,-2.223,-21.598,-2.67,-16.583,-11.029,-16.194,-11.676,-15.623,-14.868]],
        [1.2,[-21.536,-1.844,-21.845,-2.215,-21.872,-2.605,-21.616,-3.014,-16.588,-11.06,-16.196,-11.687,-15.631,-14.892]],
        [1.5,[-21.63,-2.445,-21.877,-2.815,-21.877,-3.185,-21.63,-3.555,-16.594,-11.109,-16.198,-11.703,-15.643,-14.93]],
        [3,[-21.805,-5.414,-21.935,-5.805,-21.854,-6.146,-21.563,-6.437,-16.586,-11.414,-16.195,-11.805,-15.724,-15.172]],
        [4,[-21.829,-7.316,-21.943,-7.772,-21.805,-8.13,-21.414,-8.391,-16.504,-11.664,-16.168,-11.888,-15.798,-15.394]],
    ]);
    const tipHalf = -tabP2[13] + (top < 12 ? 0.06 * (12 - top) : 0);
    const tabPt = (dx: number, dy: number, sign: 1 | -1) => [fc + sign * dx, top + dy * tabScaleY] as const;
    const frontTab = (() => {
        const q = tabP2;
        const seg = (sign: 1 | -1) => {
            const a = tabPt(q[0], q[1], sign), b1 = tabPt(q[2], q[3], sign), b2 = tabPt(q[4], q[5], sign),
                c = tabPt(q[6], q[7], sign), d = tabPt(q[8], q[9], sign), e1 = tabPt(q[10], q[11], sign);
            return { a, b1, b2, c, d, e1 };
        };
        const lft = seg(1), rgt = seg(-1);
        return [
            L(lft.a[0], lft.a[1]),
            C(lft.b1[0], lft.b1[1], lft.b2[0], lft.b2[1], lft.c[0], lft.c[1]),
            L(lft.d[0], lft.d[1]),
            C(lft.e1[0], lft.e1[1], fc + q[12], top - tabH, fc - tipHalf, top - tabH),
            L(fc + tipHalf, top - tabH),
            C(fc - q[12], top - tabH, rgt.e1[0], rgt.e1[1], rgt.d[0], rgt.d[1]),
            L(rgt.c[0], rgt.c[1]),
            C(rgt.b2[0], rgt.b2[1], rgt.b1[0], rgt.b1[1], rgt.a[0], rgt.a[1]),
            L(fc + 20, top),
        ].join('');
    })();

    // Dust top flap contour segment (side column xa..xb), left to right.
    // V-notch at centre when dustNotch (6 wide, 6 deep at W>60).
    const dustTop = (xa: number, xb: number, rightDiagX: number) => {
        const tl = xa + dustInset;
        const tr = tl + dustTopW;
        const mid = xa + W / 2;
        const notchDepth = W > 60 ? 6 : Math.min(6, 3 + (W - dustDepth) / 10); // 6 deep at W69.5+ (cut sweep)
        const notch = dustNotch
            ? L(mid - 3, dustTopY) + L(mid - 3, dustTopY + notchDepth - 3)
              + C(mid - 3, dustTopY + notchDepth - 1.343, mid - 1.657, dustTopY + notchDepth, mid, dustTopY + notchDepth)
              + C(mid + 1.657, dustTopY + notchDepth, mid + 3, dustTopY + notchDepth - 1.343, mid + 3, dustTopY + notchDepth - 3)
              + L(mid + 3, dustTopY)
            : '';
        return [
            L(xa + s, body - s), L(tl, dustTopY), notch, L(tr, dustTopY),
            L(tr + (t >= 3 ? 2 : 1), body - s), L(rightDiagX, body),
        ].join('');
    };

    // Euro tab
    const euroHalf = (Lw < 160 ? 45 : Math.max(45, 0.375 * Lw)) / 2; // 45 tier to L147 (crease sweep), then 0.375L
    const shoulder = body - Math.min(W / 2, 60); // back flap depth W/2 capped 60 (Pacdora visual + cut sweep 2026-12-28: 180x150)
    const euroTabH = Math.max(24, 0.125 * Lw); // 24 at L180, 32.5 at L260 measured
    const euroTop = shoulder - euroTabH;
    const euroR = Math.min(4, Math.max(2, Math.round(euroTabH / 8))); // 3 default, 4 at L260

    // Tongue tip curve (fitted, exact at default)
    const tongRoot = lerpT(t, [[0.5,[1]],[1,[1.5]],[1.2,[2.5]],[1.5,[2.5]],[3,[5]],[4,[8.5]]])[0];
    const tongCtl = lerpT(t, [[0.5,[1.125,0.178,2.07]],[1,[1.12,0.181,2.065]],[1.2,[1.108,0.19,2.047]],[1.5,[1.108,0.19,2.047]],[3,[1.072,0.215,2.047]],[4,[1.108,0.19,2.062]]]);
    const [tdx, tdy1, tdy2] = lerpT(t, [[0.5,[1.688,1.233,3.209]],[1,[1.68,1.228,3.202]],[1.2,[1.662,1.215,3.186]],[1.5,[1.662,1.215,3.186]],[3,[1.608,1.178,3.14]],[4,[1.662,1.215,3.186]]]);

    const contour = [
        M(x1, frontCrease), L(x1, top), L(fc - 20, top), frontTab, L(x2, top), L(x2, body),
        notchArc(x2), dustTop(x2, x3, x3 - ci), notchArcR(x3),
        L(x3, shoulder), L(bc - euroHalf, shoulder), L(bc - euroHalf, euroTop + euroR),
        C(bc - euroHalf, euroTop + euroR / 3, bc - euroHalf + euroR / 3, euroTop, bc - euroHalf + euroR, euroTop),
        L(bc + euroHalf - euroR, euroTop),
        C(bc + euroHalf - euroR / 3, euroTop, bc + euroHalf, euroTop + euroR / 3, bc + euroHalf, euroTop + euroR),
        L(bc + euroHalf, shoulder), L(x4, shoulder), L(x4, body),
        notchArc(x4),
        // side2 dust: top width as side dust, diagonal down to x5
        L(x4 + s, body - s), L(x4 + dustInset, dustTopY),
        ...(dustNotch ? (() => { const mid = x4 + W / 2; const nd = W > 60 ? 6 : Math.min(6, 3 + (W - dustDepth) / 10);
            return [L(mid - 3, dustTopY), L(mid - 3, dustTopY + nd - 3),
            C(mid - 3, dustTopY + nd - 1.343, mid - 1.657, dustTopY + nd, mid, dustTopY + nd),
            C(mid + 1.657, dustTopY + nd, mid + 3, dustTopY + nd - 1.343, mid + 3, dustTopY + nd - 3),
            L(mid + 3, dustTopY)]; })() : []),
        L(x4 + dustInset + dustTopW, dustTopY),
        L(x4 + dustInset + dustTopW + (t >= 3 ? 2 : 1), body - s), L(x5, body),
        L(x6, body), L(x6, ty1), L(x6 + tongRoot, ty1 - 1.5),
        L(x7 - tdx, ty1 + tdy1),
        C(x7 - tdx + tongCtl[0], ty1 + tdy1 + tongCtl[1], x7, ty1 + tongCtl[2], x7, ty1 + tdy2),
        L(x7, ty2 - tdy2),
        C(x7, ty2 - tongCtl[2], x7 - tdx + tongCtl[0], ty2 - tdy1 - tongCtl[1], x7 - tdx, ty2 - tdy1),
        L(x6 + tongRoot, ty2 + 1.5), L(x6, ty2), L(x6, bot), L(x5, bot),
        // side2 bottom dust
        L(x4 + W / 2, sideDiagY), L(x4 + W / 2, tot - rBot),
        C(x4 + W / 2, tot - rBot / 3, x4 + W / 2 - rBot + 2 * rBot / 3, tot, x4 + W / 2 - rBot, tot),
        L(x4 + legInset, tot), L(x4 + legInset, bot + reliefY), arcFromLeg(x4, 1), arcToColumn(x4, 1), arcFromColumn(x4, -1),
        // back bottom
        L(backR + rBot, diagY), L(backR + rBot, tot - rBot),
        C(backR + rBot, tot - rBot / 3, backR + 2 * rBot / 3, tot, backR, tot),
        L(backL, tot),
        C(backL - 2 * rBot / 3, tot, backL - rBot, tot - rBot / 3, backL - rBot, tot - rBot),
        L(backL - rBot, diagY), L(x3 + ri, bot), arcToColumn(x3, 1), arcFromColumn(x3, -1), arcToLeg(x3, -1),
        // side bottom dust
        L(x3 - legInset, tot), L(x2 + W / 2 + rBot, tot),
        C(x2 + W / 2 + rBot - 2 * rBot / 3, tot, x2 + W / 2, tot - rBot / 3, x2 + W / 2, tot - rBot),
        L(x2 + W / 2, sideDiagY), L(x2 + ri, bot), arcToColumn(x2, 1), arcFromColumn(x2, -1), arcToLeg(x2, -1),
        // front bottom legs + inner notch
        L(x2 - legInset, tot), L(innerR + rBot, tot),
        C(innerR + rBot - 2 * rBot / 3, tot, innerR, tot - rBot / 3, innerR, tot - rBot),
        L(innerR, stepY), L(innerL, stepY), L(innerL, tot - rBot),
        C(innerL, tot - rBot / 3, innerL - rBot + 2 * rBot / 3, tot, innerL - rBot, tot),
        L(x1 + legInset, tot), L(x1 + legInset, bot + reliefY), arcFromLeg(x1, 1), arcToColumn(x1, 1),
        // glue flap
        L(x0, bot - slant - short), L(x0, body + slant), L(x1, body), L(x1, frontCrease),
        'Z',
    ].join('');

    // Ticks (length t)
    const ticks = [
        M(fc - 20, top) + L(fc - 20, top + t),
        M(fc + 20, top) + L(fc + 20, top + t),
        M(x2 + t, ty2 + t) + L(x2 - t, ty2 - t) + L(x2 - t, ty1 + t) + L(x2 + t, ty1 - t),
        M(bc - (20 + t), frontCrease + 2 * t) + L(bc - (20 - t), frontCrease) + L(bc - 5, frontCrease),
        M(bc + 5, frontCrease) + L(bc + (20 - t), frontCrease) + L(bc + (20 + t), frontCrease + 2 * t),
        M(x6 - t, ty1) + L(x6, ty1),
        M(x6, ty2) + L(x6 - t, ty2),
    ].join('');

    // Front slot / handle
    const slotStraight = Lw < 160 ? Math.min(45, 0.375 * Lw) : 0.375 * Lw; // 45 cap in small-L tier (L147 cut sweep)
    const slotR = t < 0.8 ? 1.5 : 2.5 * t;
    const slotCy = top + W / 2 - 0.5 * t;
    const slotK = slotR * 0.552; // bezier circle approx; exact-ish at default via 0.828/1.5
    const hangingSlot = [
        M(fc - slotStraight / 2, slotCy + slotR),
        C(fc - slotStraight / 2 - slotK, slotCy + slotR, fc - slotStraight / 2 - slotR, slotCy + slotK, fc - slotStraight / 2 - slotR, slotCy),
        C(fc - slotStraight / 2 - slotR, slotCy - slotK, fc - slotStraight / 2 - slotK, slotCy - slotR, fc - slotStraight / 2, slotCy - slotR),
        L(fc + slotStraight / 2, slotCy - slotR),
        C(fc + slotStraight / 2 + slotK, slotCy - slotR, fc + slotStraight / 2 + slotR, slotCy - slotK, fc + slotStraight / 2 + slotR, slotCy),
        C(fc + slotStraight / 2 + slotR, slotCy + slotK, fc + slotStraight / 2 + slotK, slotCy + slotR, fc + slotStraight / 2, slotCy + slotR),
        L(fc - slotStraight / 2, slotCy + slotR), 'Z',
    ].join('');

    // Window
    const winW = Math.floor(2 * Lw / 3);
    const winH = Math.floor(2 * H / 3);
    const winR = Math.max(2, Math.round(winH / 20));
    const winCy = (frontCrease + bot) / 2;
    const winY1 = winCy - winH / 2, winY2 = winCy + winH / 2;
    const windowHole = [
        M(fc - winW / 2, winY1 + winR),
        C(fc - winW / 2, winY1 + winR / 3, fc - winW / 2 + winR / 3, winY1, fc - winW / 2 + winR, winY1),
        L(fc + winW / 2 - winR, winY1),
        C(fc + winW / 2 - winR / 3, winY1, fc + winW / 2, winY1 + winR / 3, fc + winW / 2, winY1 + winR),
        L(fc + winW / 2, winY2 - winR),
        C(fc + winW / 2, winY2 - winR / 3, fc + winW / 2 - winR / 3, winY2, fc + winW / 2 - winR, winY2),
        L(fc - winW / 2 + winR, winY2),
        C(fc - winW / 2 + winR / 3, winY2, fc - winW / 2, winY2 - winR / 3, fc - winW / 2, winY2 - winR),
        L(fc - winW / 2, winY1 + winR), 'Z',
    ].join('');

    // Euro slot (0.25L x 6, bump r5)
    const euroSlotHalf = (Lw < 160 ? 30 : Math.max(30, 0.25 * Lw)) / 2; // 30 tier with euro tab
    const euroCy = shoulder - 12;
    const euroSlot = [
        M(bc - euroSlotHalf + 3, euroCy + 3),
        C(bc - euroSlotHalf + 1.343, euroCy + 3, bc - euroSlotHalf, euroCy + 1.657, bc - euroSlotHalf, euroCy),
        C(bc - euroSlotHalf, euroCy - 1.657, bc - euroSlotHalf + 1.343, euroCy - 3, bc - euroSlotHalf + 3, euroCy - 3),
        L(bc - 5.196, euroCy - 3),
        C(bc - 4.124, euroCy - 4.856, bc - 2.144, euroCy - 6, bc, euroCy - 6),
        C(bc + 2.144, euroCy - 6, bc + 4.124, euroCy - 4.856, bc + 5.196, euroCy - 3),
        L(bc + euroSlotHalf - 3, euroCy - 3),
        C(bc + euroSlotHalf - 1.343, euroCy - 3, bc + euroSlotHalf, euroCy - 1.657, bc + euroSlotHalf, euroCy),
        C(bc + euroSlotHalf, euroCy + 1.657, bc + euroSlotHalf - 1.343, euroCy + 3, bc + euroSlotHalf - 3, euroCy + 3),
        L(bc - euroSlotHalf + 3, euroCy + 3), 'Z',
    ].join('');

    const thumbNotch = [
        M(bc - 5, frontCrease),
        C(bc - 5, frontCrease + 2.761, bc - 2.761, frontCrease + 5, bc, frontCrease + 5),
        C(bc + 2.761, frontCrease + 5, bc + 5, frontCrease + 2.761, bc + 5, frontCrease),
        L(bc - 5, frontCrease), 'Z',
    ].join('');

    const creases = [
        line(fc + 20, top, fc - 20, top),
        line(bc + euroHalf, shoulder, bc - euroHalf, shoulder),
        line(x1, frontCrease, x2, frontCrease),
        line(x2 - ri, bot, x1 + ri, bot),
        line(x1, body, x1, bot - short),
        line(x2 + ci, body, x3 - ci, body),
        line(x3, body, x3, bot - short),
        line(x3 - ri, bot, x2 + ri, bot),
        line(x2, bot - short, x2, ty2),
        line(x2, ty1, x2, body),
        line(x3, body, bc - 20, body),
        line(bc + 20, body, x4, body),
        line(x4, body, x4, bot - short),
        line(x4 - ri, bot, x3 + ri, bot),
        line(x4 + ci, body, x5, body),
        line(x5, body, x5, bot),
        line(x5, bot, x4 + ri, bot),
        line(x6, ty2, x6, ty1),
    ];

    // Bleed: landmark offset sequence (exact at default; bounds exact elsewhere)
    const b = bleed;
    const rb = rBot + b;
    const bleedPath = [
        M(innerL + b, tot - rBot), L(innerL + b, stepY + b), L(innerR - b, stepY + b), L(innerR - b, tot - rBot),
        C(innerR - b, tot + b - rb / 3, innerR - b + rb / 3, tot + b, innerR + rBot, tot + b),
        L(x2 + b - 0.5, tot + b), L(x2 + b - 0.5, bot + 2 * b + 0.411), L(x2 + W / 2 - b, stepY + b - 1.772),
        L(x2 + W / 2 - b, tot - rBot),
        C(x2 + W / 2 - b, tot + b - rb / 3, x2 + W / 2 - b + rb / 3, tot + b, x2 + W / 2 + rBot, tot + b),
        L(x3 + b - 0.5, tot + b), L(x3 + b - 0.5, bot + 2 * b + 0.368), L(backL - rBot - b, stepY + b - 1.763),
        L(backL - rBot - b, tot - rBot),
        C(backL - rBot - b, tot + b - rb / 3, backL - rBot - b + rb / 3, tot + b, backL, tot + b),
        L(backR, tot + b),
        C(backR + rBot + b - rb / 3, tot + b, backR + rBot + b, tot + b - rb / 3, backR + rBot + b, tot - rBot),
        L(backR + rBot + b, stepY + b - 1.763), L(x4 - b + 0.5, bot + 2 * b + 0.368), L(x4 - b + 0.5, tot + b),
        L(x4 + W / 2 - rBot, tot + b),
        C(x4 + W / 2 + b - rb / 3, tot + b, x4 + W / 2 + b, tot + b - rb / 3, x4 + W / 2 + b, tot - rBot),
        L(x4 + W / 2 + b, stepY + b - 1.723), L(x5 + 1.208, bot + b), L(x6 + b, bot + b),
        L(x6 + b, ty2 + b + 1.221), L(x7 - 1.22, ty2 + 1.73),
        C(x7 + b - 1.407, ty2 + 1.286, x7 + b, ty2 - 0.361, x7 + b, ty2 - tdy2),
        L(x7 + b, ty1 + tdy2),
        C(x7 + b, ty1 + 0.361, x7 + b - 1.407, ty1 - 1.286, x7 - 1.22, ty1 - 1.73),
        L(x6 + b, ty1 - b - 1.221), L(x6 + b, body - b), L(x5 + 1.029, body - b),
        L(x5 - 1.531, body - b - 1.992), L(x5 - 2.564, dustTopY - b), L(x4 + 1.564, dustTopY - b),
        L(x4 + 1.026, shoulder - b), L(bc + euroHalf + b, shoulder - b), L(bc + euroHalf + b, euroTop + euroR),
        C(bc + euroHalf + b, euroTop + euroR - 2 * (euroR + b) / 3, bc + euroHalf + b - (euroR + b) / 3, euroTop - b, bc + euroHalf - euroR, euroTop - b),
        L(bc - euroHalf + euroR, euroTop - b),
        C(bc - euroHalf - b + (euroR + b) / 3, euroTop - b, bc - euroHalf - b, euroTop + euroR - 2 * (euroR + b) / 3, bc - euroHalf - b, euroTop + euroR),
        L(bc - euroHalf - b, shoulder - b), L(x3 - 1.026, shoulder - b), L(x3 - 1.564, dustTopY - b),
        ...(dustDepth < W - 0.001 ? [L(x2 + b, dustTopY - b), L(x2 + b, top - b)] : []),
        L(fc + 24.31, top - b),
        C(fc + 24.258, top - b - 0.115, fc + 24.2, top - b - 0.231, fc + 24.137, top - b - 0.346),
        L(fc + tipHalf + 4.389, top - tabH - 0.394),
        C(fc + tipHalf + 3.442, top - tabH - 2.131, fc + tipHalf + 1.979, top - tabH - b, fc + tipHalf, top - tabH - b),
        L(fc - tipHalf, top - tabH - b),
        C(fc - tipHalf - 1.978, top - tabH - b, fc - tipHalf - 3.442, top - tabH - 2.131, fc - tipHalf - 4.389, top - tabH - 0.394),
        L(fc - 24.137, top - b - 0.346),
        C(fc - 24.2, top - b - 0.231, fc - 24.258, top - b - 0.115, fc - 24.31, top - b),
        L(x1 - b, top - b), L(x1 - b, body - b + 0.698), L(x0 - b, body + slant - (2.302 + 0.767 * (b - 3))),
        L(x0 - b, bot - slant + 2.102 + 0.717 * (b - 3)), L(x1 - b + 0.5, bot + b - 0.764), L(x1 - b + 0.5, tot + b),
        L(innerL - rBot, tot + b),
        C(innerL + b - rb / 3, tot + b, innerL + b, tot + b - rb / 3, innerL + b, tot - rBot), 'Z',
    ].join('');

    // Flute bleed (b=5): true 5mm offset of the contour as Pacdora draws it
    // in the temporary .ai exports at t=1/1.2/1.5/3/4. Bottom/euro arcs are
    // split into two cubics; diagonal points are offset-line intersections;
    // front-tab/tongue curve points are fitted through the measured
    // thicknesses (exact at t=1, 1.2, 1.5, 3, 4).
    const bleedFlute = (): string => {
        const riT = ri;
        const diagYT = sideDiagY;
        const inL = innerL;
        const inR = innerR;
        const bkL = backL;
        const bkR = backR;
        const k = rb / 9;
        // Quarter arc split in two cubics, Pacdora constants at rb=9.
        const arcSE = (x: number, y: number) =>
            C(x, y + 2.714 * k, x + 0.821 * k, y + 4.893 * k, x + 2.464 * k, y + 6.536 * k) +
            C(x + 4.107 * k, y + 8.179 * k, x + 6.286 * k, y + rb, x + rb, y + rb);
        const arcSW = (x: number, y: number) => // from (x,y+rb) to (x+rb,y)
            C(x + 2.714 * k, y + rb, x + 4.893 * k, y + rb - 0.821 * k, x + 6.536 * k, y + rb - 2.464 * k) +
            C(x + 8.179 * k, y + rb - 4.107 * k, x + rb, y + rb - 6.286 * k, x + rb, y);
        const arcNW = (x: number, y: number) => // from (x,y+rb) to (x+rb,y), mirrored controls
            C(x + 2.714 * k, y + rb, x + 4.893 * k, y + rb - 0.821 * k, x + 6.536 * k, y + rb - 2.464 * k) +
            C(x + 8.179 * k, y + rb - 4.107 * k, x + rb, y + rb - 6.286 * k, x + rb, y);
        const arcNE = (x: number, y: number) => // from (x,y+rb) to (x+rb,y)
            C(x + 2.714 * k, y + rb, x + 4.893 * k, y + rb - 0.821 * k, x + 6.536 * k, y + rb - 2.464 * k) +
            C(x + 8.179 * k, y + rb - 4.107 * k, x + rb, y + rb - 6.286 * k, x + rb, y);
        // Offset line (distance b, sign s) of A->B: y at x / x at y.
        const offY = (ax: number, ay: number, bx: number, by: number, s: number, x: number) => {
            const dx = bx - ax, dy = by - ay;
            const c = dy * ax - dx * ay + s * b * Math.hypot(dx, dy);
            return (dy * x - c) / dx;
        };
        const offX = (ax: number, ay: number, bx: number, by: number, s: number, y: number) => {
            const dx = bx - ax, dy = by - ay;
            const c = dy * ax - dx * ay + s * b * Math.hypot(dx, dy);
            return (c + dx * y) / dy;
        };
        const lerpPts = (pts: [number, number[]][]): number[] => {
            if (t <= pts[0][0]) return pts[0][1];
            for (let i = 1; i < pts.length; i++) {
                if (t <= pts[i][0]) {
                    const u = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
                    return pts[i][1].map((v, j) => pts[i - 1][1][j] + u * (v - pts[i - 1][1][j]));
                }
            }
            return pts[pts.length - 1][1];
        };
        // Front tab bleed, rel fc / (top-b): [dxTop, smallC..., diagDx, diagY-(top-b), arc...]
        const tabP = lerpPts([
            [1, [26.026, -0.045, -0.08, -0.092, -0.161, -0.14, -0.242, 20.87, -8.601, -1.359, -2.266, -3.36, -3.399]],
            [1.2, [26.231, -0.111, -0.22, -0.236, -0.442, -0.375, -0.664, 20.828, -8.71, -1.371, -2.193, -3.35, -3.29]],
            [1.5, [26.499, -0.177, -0.443, -0.413, -0.885, -0.709, -1.328, 20.754, -8.883, -1.385, -2.078, -3.327, -3.117]],
            [3, [26.837, 0.292, -1.863, -0.287, -3.521, -1.738, -4.973, 20.121, -9.95, -1.367, -1.367, -3.016, -2.05]],
            [4, [26.404, -0.276, -1.104, -0.769, -3.838, -3.187, -7.551, 19.187, -10.824, -1.464, -0.784, -2.759, -1.176]],
        ]);
        const tipEnd = lerpPts([[1, [14.868]], [1.2, [14.892]], [1.5, [14.93]], [3, [15.172]], [4, [15.394]]])[0];
        // Tongue bleed: [rootDy, tipDx(from x7), tipDy(from ty), arc c1dx,c1dy,c2dx,c2dy]
        const tongP = lerpPts([
            [1, [5.998, -0.879, 3.708, 3.919, -0.636, 5.879, -2.939]],
            [1.2, [6.144, -0.817, 3.713, 3.878, -0.665, 5.817, -2.965]],
            [1.5, [6.144, -0.817, 3.713, 3.878, -0.665, 5.817, -2.965]],
            [3, [6.599, -0.627, 3.724, 3.751, -0.75, 5.627, -3.038]],
            [4, [5.96, -0.817, 3.713, 3.878, 3.335, 5.817, 1.031]],
        ]);
        const dustR = x4 + dustInset + dustTopW; // cut dust top right x
        const dustSideR = (y: number) => offX(dustR, dustTopY, dustR + (t >= 3 ? 2 : 1), body - s, 1, y);
        const dustSideL = (xa: number, y: number) =>
            offX(xa + dustInset, dustTopY, xa + s, body - s, -1, y);
        const dustDiag = (x: number) =>
            offY(dustR + (t >= 3 ? 2 : 1), body - s, x5, body, 1, x);
        // Intersection of offset dust diagonal with offset dust right side.
        const dustCorner = (): [number, number] => {
            const ax = dustR, ay = dustTopY, bx = dustR + (t >= 3 ? 2 : 1), by = body - s;
            const cx = bx, cy = by, dx2 = x5, dy2 = body;
            const line = (px: number, py: number, qx: number, qy: number, sg: number) => {
                const ddx = qx - px, ddy = qy - py;
                return [ddy, -ddx, ddy * px - ddx * py + sg * b * Math.hypot(ddx, ddy)] as const;
            };
            const [a1, b1, c1] = line(ax, ay, bx, by, 1);
            const [a2, b2, c2] = line(cx, cy, dx2, dy2, 1);
            const det = a1 * b2 - a2 * b1;
            return [(c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det];
        };
        const glueTopY = (x: number) => offY(x0, body + slant, x1, body, 1, x);
        const shortT = t <= 1.2 ? 0.2 : t <= 1.5 ? 0.3 : t <= 3 ? 0.7 : 0.8;
        const glueBotDy = t <= 1.2 ? 4.487 : t <= 1.5 ? 4.587 : t <= 3 ? 4.987 : 5.087;
        const glueBotY = (x: number) => offY(x0, bot - glueBotDy, x1, bot - shortT, -1, x);
        const euroArcR = (x: number, y: number) => // from (x,y+8) to (x-8,y)?? right euro arc
            C(x, y + 5.619, x - 0.738, y + 3.691, x - 2.214, y + 2.214) +
            C(x - 3.691, y + 0.738, x - 5.619, y, x - 8, y);
        const euroArcL = (x: number, y: number) => // from (x,y) to (x-8,y+8)
            C(x - 2.381, y, x - 4.309, y + 0.738, x - 5.786, y + 2.214) +
            C(x - 7.262, y + 3.691, x - 8, y + 5.619, x - 8, y + 8);
        const tongEndDy = lerpPts([[1,[3.202]],[1.2,[3.186]],[1.5,[3.186]],[3,[3.14]],[4,[3.186]]])[0];
        const tongueSeg = t > 3 ? [
            L(x6 + b, ty2 + 5.96), L(x6 + b + 3.488, ty2 + 6.575),
            L(x7 - 0.817, ty2 + 3.713),
            C(x7 + 3.061, ty2 + 3.048, x7 + b, ty2 + 0.748, x7 + b, ty2 - tongEndDy),
            L(x7 + b, ty1 + tongEndDy),
            C(x7 + b, ty1 - 0.748, x7 + 3.061, ty1 - 3.048, x7 - 0.817, ty1 - 3.713),
            L(x6 + b + 3.488, ty1 - 6.575), L(x6 + b, ty1 - 5.96),
        ] : [
            L(x6 + b, ty2 + tongP[0]), L(x7 + tongP[1], ty2 + tongP[2]),
            C(x7 + tongP[1] + tongP[3], ty2 + tongP[2] + tongP[4], x7 + b, ty2 + tongP[2] + tongP[6], x7 + b, ty2 - tongEndDy),
            L(x7 + b, ty1 + tongEndDy),
            C(x7 + b, ty1 - tongP[2] - tongP[6], x7 + tongP[1] + tongP[3], ty1 - tongP[2] - tongP[4], x7 + tongP[1], ty1 - tongP[2]),
            L(x6 + b, ty1 - tongP[0]),
        ];
        const ts = Math.min(1, top / 12); // tab bleed dy scale: curve must not dip below -b when top < 12
        return [
            M(inL + b, tot - rBot), L(inL + b, stepY + b), L(inR - b, stepY + b), L(inR - b, tot - rBot),
            arcSE(inR - b, tot - rBot),
            L(x2 + b - legInset, tot + b),
            L(x2 + b - legInset, offY(x2 + riT, bot, x2 + W / 2, diagYT, -1, x2 + b - legInset)),
            L(x2 + W / 2 - b, offY(x2 + riT, bot, x2 + W / 2, diagYT, -1, x2 + W / 2 - b)),
            L(x2 + W / 2 - b, tot - rBot), arcSE(x2 + W / 2 - b, tot - rBot),
            L(x3 + b - legInset, tot + b),
            L(x3 + b - legInset, offY(bkL - rBot, stepY, x3 + riT, bot, 1, x3 + b - legInset)),
            L(bkL - rBot - b, offY(bkL - rBot, stepY, x3 + riT, bot, 1, bkL - rBot - b)),
            L(bkL - rBot - b, tot - rBot), arcSE(bkL - rBot - b, tot - rBot),
            L(bkR, tot + b), arcSW(bkR, tot - rBot),
            L(bkR + rBot + b, offY(bkR + rBot, stepY, x4 - riT, bot, -1, bkR + rBot + b)),
            L(x4 - b + legInset, offY(bkR + rBot, stepY, x4 - riT, bot, -1, x4 - b + legInset)),
            L(x4 - b + legInset, tot + b), L(x4 + W / 2 - rBot, tot + b),
            arcSW(x4 + W / 2 - rBot, tot - rBot),
            L(x4 + W / 2 + b, offY(x5, bot, x4 + W / 2, diagYT, 1, x4 + W / 2 + b)),
            L(offX(x5, bot, x4 + W / 2, diagYT, 1, bot + b), bot + b),
            L(x6 + b, bot + b),
            ...tongueSeg,
            L(x6 + b, body - b),
            L(offX(dustR + (t >= 3 ? 2 : 1), body - s, x5, body, 1, body - b), body - b),
            L(dustCorner()[0], dustCorner()[1]),
            L(dustSideR(dustTopY - b), dustTopY - b),
            L(dustSideL(x4, dustTopY - b), dustTopY - b),
            L(dustSideL(x4, shoulder - b), shoulder - b),
            L(bc + euroHalf + b, shoulder - b), L(bc + euroHalf + b, euroTop + euroR),
            euroArcR(bc + euroHalf + b, euroTop - b),
            L(bc - euroHalf + 3, euroTop - b),
            euroArcL(bc - euroHalf + 3, euroTop - b),
            L(bc - euroHalf - b, shoulder - b),
            L(offX(x3 - dustInset, dustTopY, x3 - s, body - s, 1, shoulder - b), shoulder - b),
            L(offX(x3 - dustInset, dustTopY, x3 - s, body - s, 1, dustTopY - b), dustTopY - b),
            // Dust shallower than W (large W / small L): step down at the front
            // flap edge like paper bleed, else a diagonal cuts across the top.
            ...(dustDepth < W - 0.001 ? [L(x2 + b, dustTopY - b), L(x2 + b, top - b)] : []),
            ...(t > 3 ? [
                L(fc + 26.404, top - b), L(fc + 26.68, top - b - 1.104 * ts),
                C(fc + 27.363, top - b - 3.838 * ts, fc + 26.533, top - b - 5.988 * ts, fc + 24.187, top - b - 7.551 * ts),
                L(fc + 19.277, top - b - 10.824 * ts),
                C(fc + 18.102, top - b - 11.608 * ts, fc + 16.807, -b, fc + tipEnd, -b),
                L(fc - tipEnd, -b),
                C(fc - 16.807, -b, fc - 18.102, top - b - 11.608 * ts, fc - 19.277, top - b - 10.824 * ts),
                L(fc - 24.187, top - b - 7.551 * ts),
                C(fc - 26.533, top - b - 5.988 * ts, fc - 27.363, top - b - 3.838 * ts, fc - 26.68, top - b - 1.104 * ts),
                L(fc - 26.404, top - b),
            ] : [
                L(fc + tabP[0], top - b),
                C(fc + tabP[0] + tabP[1], top - b + tabP[2] * ts, fc + tabP[0] + tabP[3], top - b + tabP[4] * ts, fc + tabP[0] + tabP[5], top - b + tabP[6] * ts),
                L(fc + tabP[7], top - b + tabP[8] * ts),
                C(fc + tabP[7] + tabP[9], top - b + (tabP[8] + tabP[10]) * ts, fc + tabP[7] + tabP[11], -b, fc + tipEnd, -b),
                L(fc - tipEnd, -b),
                C(fc - tabP[7] - tabP[11], -b, fc - tabP[7] - tabP[9], top - b + (tabP[8] + tabP[10]) * ts, fc - tabP[7], top - b + tabP[8] * ts),
                L(fc - tabP[0] - tabP[5], top - b + tabP[6] * ts),
                C(fc - tabP[0] - tabP[3], top - b + tabP[4] * ts, fc - tabP[0] - tabP[1], top - b + tabP[2] * ts, fc - tabP[0], top - b),
            ]),
            L(x1 - b, top - b), L(x1 - b, glueTopY(x1 - b)), L(x0 - b, glueTopY(x0 - b)),
            L(x0 - b, glueBotY(x0 - b)), L(x1 - b + legInset, glueBotY(x1 - b + legInset)),
            L(x1 - b + legInset, tot + b), L(inL - rBot, tot + b),
            arcNE(inL - rBot, tot - rBot), 'Z',
        ].join('');
    };

    const rect = (x: number, y: number, w: number, h: number): Pt[] =>
        [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
    const poly = (...pts: [number, number][]): Pt[] => pts.map(([x, y]) => pt(x, y));
    // Uniform positive winding (y-down) for every panel, as on the
    // reference boxes: glue/bottom polygons below are listed the other
    // way round, and a panel wound against the rest reads as already
    // flipped, so the editor's inside view mirrors it wrongly.
    const orient = (polygon: Pt[]): Pt[] =>
        polygon.reduce((s, q, i) => {
            const n = polygon[(i + 1) % polygon.length];
            return s + q.x * n.y - n.x * q.y;
        }, 0) < 0 ? [...polygon].reverse() : polygon;
    const panel = (
        id: string, name: string, polygon: Pt[], foldAngle: number,
        parentId?: string, hinge?: [Pt, Pt],
    ): Panel => ({
        id, name, polygon: orient(polygon), foldAngle, side: 'outside',
        ...(parentId ? { parentId } : {}),
        ...(hinge ? { hinge: { a: hinge[0], b: hinge[1] } } : {}),
    } as Panel);
    const roundedHole = (cx: number, cy: number, w: number, h: number, r: number): Pt[] =>
        poly([cx - w / 2 + r, cy - h / 2], [cx + w / 2 - r, cy - h / 2], [cx + w / 2, cy - h / 2 + r],
            [cx + w / 2, cy + h / 2 - r], [cx + w / 2 - r, cy + h / 2], [cx - w / 2 + r, cy + h / 2],
            [cx - w / 2, cy + h / 2 - r], [cx - w / 2, cy - h / 2 + r]);

    const panels: Panel[] = [
        panel('front', 'Front', rect(x1, body, Lw, bot - body), 0),
        panel('glue', 'Glue flap', poly([x1, body], [x0, body + slant], [x0, bot - slant - short], [x1, bot - short]), 90, 'front',
            [pt(x1, body), pt(x1, bot)]),
        panel('side', 'Side', rect(x2, body, W, bot - body), 90, 'front',
            [pt(x2, body), pt(x2, bot)]),
        panel('back', 'Back', poly([x3, body], [bc - 5, frontCrease], [bc - 3.5, frontCrease + 3.3], [bc, frontCrease + 5],
            [bc + 3.5, frontCrease + 3.3], [bc + 5, frontCrease], [x4, body], [x4, bot], [x3, bot]), 90, 'side',
            [pt(x3, body), pt(x3, bot)]),
        panel('side2', 'Side', rect(x4, body, x5 - x4, bot - body), 90, 'back',
            [pt(x4, body), pt(x4, bot)]),
        panel('lid-front', 'Lid front', rect(x5, body, x6 - x5, bot - body), -90, 'side2',
            [pt(x5, body), pt(x5, bot)]),
        panel('tongue', 'Tuck tongue', poly([x6, ty1], [x7 - 17.5, ty1 - 1.5], [x7 - tdx, ty1 + tdy1],
            [x7, ty1 + tdy2], [x7, ty2 - tdy2], [x7 - tdx, ty2 - tdy1], [x7 - 17.5, ty2 + 1.5], [x6, ty2]), 90, 'lid-front',
            [pt(x6, ty1), pt(x6, ty2)]),
        panel('front-top', 'Front top flap', rect(x1, top, Lw, frontCrease - top), 90, 'front',
            [pt(x1, frontCrease), pt(x2, frontCrease)]),
        // Tab folds back -90 so it stays upright when the flap folds down.
        panel('front-tab', 'Front tab', poly([fc - 20, top], [fc - 21.5, top - 1.91 * tabScaleY],
            [fc - 16.569, top - 10.958 * tabScaleY], [fc - tipHalf, top - tabH], [fc + tipHalf, top - tabH],
            [fc + 16.569, top - 10.958 * tabScaleY], [fc + 21.504, top - 1.91 * tabScaleY], [fc + 20, top]), -90, 'front-top',
            [pt(fc - 20, top), pt(fc + 20, top)]),
        panel('back-top', 'Back top flap', poly([x3, body], [x3, shoulder], [x4, shoulder], [x4, body]), 90, 'back',
            [pt(x3, body), pt(x4, body)]),
        panel('back-tab', 'Hanging tab', poly([bc - euroHalf, shoulder], [bc - euroHalf, euroTop + euroR],
            [bc - euroHalf + 3, euroTop], [bc + euroHalf - 3, euroTop], [bc + euroHalf, euroTop + euroR],
            [bc + euroHalf, shoulder]), -90, 'back-top',
            [pt(bc - euroHalf, shoulder), pt(bc + euroHalf, shoulder)]),
        panel('dust-top', 'Dust flap', poly([x2 + dustInset, dustTopY], [x2 + dustInset + dustTopW, dustTopY],
            [x3 - ci, body], [x2 + ci, body]), 90, 'side', [pt(x2, body), pt(x3, body)]),
        panel('dust-top2', 'Dust flap', poly([x4 + dustInset, dustTopY], [x4 + dustInset + dustTopW, dustTopY],
            [x5, body], [x4 + ci, body]), 90, 'side2', [pt(x4, body), pt(x5, body)]),
        panel('front-bottom', 'Front bottom flap', poly([x1 + legInset, bot], [x1 + legInset, tot],
            [innerL - rBot, tot], [innerL, tot - rBot], [innerL, stepY], [innerR, stepY],
            [innerR, tot - rBot], [innerR + rBot, tot], [x2 - legInset, tot], [x2 - legInset, bot]), 90, 'front',
            [pt(x1, bot), pt(x2, bot)]),
        panel('back-bottom', 'Back bottom flap', poly([x3 + ri, bot], [backL - rBot, stepY],
            [backL - rBot, tot - rBot], [backL, tot], [backR, tot], [backR + rBot, tot - rBot],
            [backR + rBot, stepY], [x4 - ri, bot]), 90, 'back', [pt(x3, bot), pt(x4, bot)]),
        panel('dust-bottom', 'Dust flap', poly([x2 + ri, bot], [x2 + W / 2, stepY], [x2 + W / 2, tot - rBot],
            [x2 + W / 2 + rBot, tot], [x3 - legInset, tot], [x3 - legInset, bot]), 90, 'side',
            [pt(x2, bot), pt(x3, bot)]),
        panel('dust-bottom2', 'Dust flap', poly([x4 + legInset, bot], [x4 + legInset, tot],
            [x4 + W / 2 - rBot, tot], [x4 + W / 2, tot - rBot], [x4 + W / 2, stepY], [x5, bot]), 90, 'side2',
            [pt(x4, bot), pt(x5, bot)]),
    ];
    // Pacdora 3D motion: tube/glue fixed folded, all flaps unfold
    // together from closed; dust/bottom finish slightly early.
    const STAGES: Record<string, [number, number]> = {
        front: [0, 0], glue: [0, 0], side: [0, 0], back: [0, 0], side2: [0, 0],
        'dust-top': [0, 0.85], 'dust-top2': [0, 0.85],
        'front-bottom': [0, 0.85], 'back-bottom': [0, 0.85],
        'dust-bottom': [0, 0.85], 'dust-bottom2': [0, 0.85],
        'front-top': [0, 1], 'front-tab': [0, 1],
        'back-top': [0, 1], 'back-tab': [0, 1],
        'lid-front': [0, 1], tongue: [0, 1],
    };
    for (const p of panels) {
        p.foldStage = STAGES[p.id];
        // Dust flaps sit 1deg under the main flaps (layering, no z-fight).
        if (p.id.startsWith('dust-')) p.foldAngle = 89;
    }
    panels[0].holes = [roundedHole(fc, winCy, winW, winH, winR)];
    panels[7].holes = [roundedHole(fc, slotCy, slotStraight + 2 * slotR, 2 * slotR, slotR)];
    panels[10].holes = [poly([bc - euroSlotHalf + 3, euroCy + 3], [bc - euroSlotHalf, euroCy],
        [bc - euroSlotHalf + 3, euroCy - 3], [bc - 5.196, euroCy - 3], [bc, euroCy - 6],
        [bc + 5.196, euroCy - 3], [bc + euroSlotHalf - 3, euroCy - 3], [bc + euroSlotHalf, euroCy],
        [bc + euroSlotHalf - 3, euroCy + 3])];
    for (const p of panels) if (p.holes) p.holes = p.holes.map(orient);

    const [iL, iH, oL, oW, oH] = sizeOffsets(t);
    return {
        panels,
        cutPath: contour + ticks + hangingSlot + windowHole + euroSlot + thumbNotch,
        creasePaths: creases,
        // Exact landmark bleed only at the measured default size (keeps
        // default/B/C segment-exact); true offset bleed elsewhere.
        bleedPath: Lw === 180 && W === 50 && H === 120
            ? (b >= 5 ? bleedFlute() : bleedPath)
            : offsetBleedPath(contour, b, x7, tot),
        safePath: safePathFor(panels),
        bleed,
        dxfBleed: true,
        overallSize: {
            minX: 0, minY: 0, maxX: f(x7), maxY: f(tot),
            width: f(x7), height: f(tot),
        },
        sizes: {
            inner: { length: f(Lw + iL), width: f(W + iL), depth: f(H + iH) },
            knife: { length: Lw, width: W, depth: H },
            outer: { length: f(Lw + oL), width: f(W + oW), depth: f(H + oH) },
            foldOffset: 0,
        },
    } as DielineResult;
}

export const generateHanging102052 = generateDieline;
