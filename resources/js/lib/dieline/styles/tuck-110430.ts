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
 * Pacdora 110430 "Tuck end bottle box" (folding carton, auto-lock bottom,
 * tuck top with neck-holder liner flap on panel 2).
 *
 * Measured from Sarim's .ai at L89 x W89 x H237 mm, t = 0.5 (350g white):
 * single piece, cut/design 371.5 x 407.25 mm.
 * Panels x: glue 16 | 89 | 89 | 89 | 88.5 (= W - t). Body y 108.25..344.75
 * (depth H - t). Top dust flaps (panels 1,3) depth 40 tapered; panel 2 neck
 * holder width 88 (= panel - 2t), holder 84 + hinge 23.75, hole dia 33
 * centred, 12 radial slits length 10, crease circle r26.5, corner r15;
 * panel 4 tuck tip 18 + main 88, tip corners r9 inset 0.4.
 * Bottom auto-lock: minor flaps depth 44.5 curved diagonal, major 62.5
 * with 45-degree diagonal crease. Bleed 3 mm offset except glue side
 * (bleed x = 13, i.e. 3 left of glue edge x=16... cut min x is 0 at glue
 * bottom, bleed min x 13 relative panel origin) and tuck tip bleed 1.25.
 *
 * Pacdora Details default: Glue G16 GT10; Tuck C18 E8 CR9 CX0.4 Y1.5;
 * Auto-lock B1 18 BT5 BY1 4 BR1 4 BX1 0.5 BX2 8 BT2 30 BR0.5 SA0.25 NX2
 * R0.5 BT3 5 BT4 50; Liner D1 23.75 W2 84 R1 16.5 R2 15 R3 26.5;
 * Closure side A40 ATT5 AR5; Bleed 3.
 *
 * Materials (Pacdora 2026-12-24, corrected): design 371 x 407.25 for ALL
 * flutes (earlier 373.5/374.3 readings were wrong). Paperboard design
 * 371.5 x 407.25. Flute allowance a=t: body top y=107.75+a (at default),
 * body depth H-a, holder/tuck inset a, tuck tip y=0.75+2a, last panel
 * W-min(a,1), bleed 5 (paper 3). Ranges: N 0.8-1, F 1-1.2, E 1.2-1.8,
 * Custom corrugated 0.8-1.8 (max inferred); B/C/BE/A+ greyed. F vs E at t1.2 differ only
 * in tuck tick y (18.05 vs 18.25), tip curve split, and Info sizes, so
 * stock identity comes from params.measuredEditorStock when wired;
 * thickness-only fallback treats t>0.55 as corrugated (custom paper
 * t>0.55 ambiguity remains).
 *
 * Sizes (Pacdora Info): paper t0.27 inner 88.74 outer 89.14 h236.46/237.46,
 * t0.5 88.4/89.4 h235.9/237.9; N t1 inner88 outer90 h235/239;
 * F t1.2 inner88 outer90.4 h234.8/239.6; E t1.2 inner87 outer90
 * h233.8/239.2. Piecewise through these points (see sizeOffsets).
 *
 * Dimension swings (Pacdora): L120 design 433.5 x 407.5, C20 A55;
 * L140 design 473.5 x 407.5, C20 CR10 A65 AR8, liner moves to panel 3;
 * W60 design 313.5 x 357.75, B1 12, A40 (A depends on L only);
 * W50 design 293.5 x 340.75, hole R11.25 W2 45 B1 10 BT2 22.5 BT4 28;
 * H150 design 371.5 x 315, C14.5 CR7 D1 15; H300 design height 476.5,
 * D1 30. Top depth = max(tuck tip C + W - 0.5, holder W2 + D1 + 0.5);
 * auto-lock major depth = minor W/2 + B1, B1 = ceil(W/5).
 * Cut/crease/bleed paths below are landmark templates transcribed segment-for-
 * segment from the .ai (147 cut incl. hole/slits, 18 straight creases +
 * crease circle (4 cubic arcs; .ai flattens it to 132 segments), 66 bleed), exact at default; offsets are
 * measured constants from panel/row landmarks. Flap formulas fit swings approximately;
 * swing-only constants are marked ASSUMPTION.
 * Large sizes (Pacdora 2026-12-24): 189x89x237 350g 574.5x410.75
 * G19 C23.25 CR12 A90 AR11; 189x189x237 790.5x580.75 G35 B1 38 W2 184;
 * 189x189x137 790.5x472 C14.5 CR7 D1 15; F width-0.5 height-2.1
 * C-0.7 CR-1 (floor 7). Flaps anchored to body crease with own depths
 * (holder W2+D1, tuck C + main W-2a, dust A); auto-lock/minor/dust
 * landmarks scale with L/W/major depth; bleed is a true polygon offset
 * of the cut contour except at exact default size (measured templates).
 */
/** Pacdora Details defaults for 110430 as functions of L/W/H/t (mm).
 * Exact at default 89x89x237 t0.5 and at measured sensitivities:
 * L120 C20 CR10 A55 AR7; H300 D1 30 (H150 D1 15, C14.5, CR7);
 * W60 B1 12 A40; W50 B1 10 BT2 22.5 BT4 28 W2 45 R1/R2 11.25;
 * t0.27 CX~0.2 R~0.25,
 * N-flute t1 CX0.8 BR/R1. Other auto-lock values constant (mapping below). */
export function tuck110430FlapDefaults(L: number, Wraw: number, H: number, t: number, stock = '') {
    const W = Math.min(Wraw, L); // Pacdora clamp W<=L
    // Glue by L+W tiers (shared Pacdora tiers, exact all sweep rows).
    const S = Math.ceil(L + W);
    const glue = S < 125 ? 13 : S < 250 ? 16 : S < 300 ? 19 : S < 350 ? 25 : S < 400 ? 35 : 45;
    // D1 = max(15, H/10 to nearest 0.25), no cap (36 at H360).
    const d1 = Math.max(15, Math.round(H / 10 * 4) / 4);
    // C = min(C_L tier, D1 - t); tiers 18/20/25 fitted (thresholds
    // bracketed 89-120 / 150-189, cap binds at 189/240).
    const cL = L < 105 ? 18 : L < 165 ? 20 : 25;
    const bottleC = Math.max(3, Math.min(cL, d1 - t));
    return {
        glue, bottleGT: 10,
        bottleC,
        bottleE: L >= 135 ? 11 : 8, // 8@120, 11@150, threshold fitted
        bottleCR: Math.round(bottleC / 2),
        bottleCX: t <= 1 ? 0.8 * t : 0.8 + (t - 1), bottleY: 0.5 + 2 * t,
        bottleB1: Math.round(W / 5 * 2) / 2, bottleBT: 5, bottleBY1: 4, bottleBR1: 4,
        bottleBX1: t, bottleBX2: 8,
        bottleBT2: Math.min(30, 30 + (W - 89) * 7.5 / 39),
        bottleBR: t, bottleSA: 0.25, bottleNX: 2, bottleR: t, bottleBT3: 5,
        bottleBT4: Math.min(50, 50 + (W - 89) * 22 / 39),
        bottleD1: d1,
        bottleW2: Math.max(10, W - 5),
        bottleR1: Math.min(16.5, 0.225 * W),
        bottleR2: Math.min(15, 0.225 * W),
        bottleR3: Math.min(16.5, 0.225 * W) + 10,
        // A through (89,40) (120,55) (140,65) (189,90): round(L/2-5), cap 90.
        bottleA: Math.max(10, Math.round(L / 2 - 5)), // no cap: 115@240
        bottleATT: 5,
        bottleAR: Math.max(3, Math.round(Math.round(L / 2 - 5) / 8)),
        bleed: stock ? (['white-350g','white-custom','kraft-custom'].includes(stock) ? 3 : 5) : (t === 0.5 ? 3 : 5), // custom white/kraft = 350g paper dieline/bleed; only overall moves with t
    };
}
export type Tuck110430FlapDefaults = ReturnType<typeof tuck110430FlapDefaults>;

const f = (v: number) => Math.round(v * 1000) / 1000;
const pt = (x: number, y: number): Pt => ({ x: f(x), y: f(y) });
const rectPts = (x: number, y: number, w: number, h: number) =>
    [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];


// --- True-offset bleed for non-default sizes -------------------------------
// Sample the cut contour (first subpath), offset every vertex outward
// (miter clamped to bevel), trim self-intersection loops keeping the
// largest, drop vertices falling inside the cut (narrow concave
// features), and clamp to sheet bounds: glue side x1-B, else overall+-B.
type XY = [number, number];
function contourPoints(path: string): XY[] {
    const body = path.slice(0, path.indexOf('Z'));
    const toks = body.match(/[MLC]|-?\d+(?:\.\d+)?/g) ?? [];
    const pts: XY[] = [];
    let i = 0, cmd = '', cur: XY = [0, 0];
    const num = () => parseFloat(toks[i++]);
    while (i < toks.length) {
        if (/[MLC]/.test(toks[i])) { cmd = toks[i++]; continue; }
        if (cmd === 'M' || cmd === 'L') {
            cur = [num(), num()]; pts.push(cur); cmd = 'L';
        } else if (cmd === 'C') {
            const c1: XY = [num(), num()], c2: XY = [num(), num()], e: XY = [num(), num()];
            for (let k = 1; k <= 8; k++) {
                const u = k / 8, v = 1 - u;
                pts.push([
                    v*v*v*cur[0] + 3*v*v*u*c1[0] + 3*v*u*u*c2[0] + u*u*u*e[0],
                    v*v*v*cur[1] + 3*v*v*u*c1[1] + 3*v*u*u*c2[1] + u*u*u*e[1],
                ]);
            }
            cur = e;
        } else break;
    }
    return pts.filter((q, j) => j === 0 ||
        Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]) > 0.01);
}
const signedArea = (pts: XY[]) => pts.reduce((acc, q, j) => {
    const n = pts[(j + 1) % pts.length];
    return acc + q[0] * n[1] - n[0] * q[1];
}, 0) / 2;
function segHit(p1: XY, p2: XY, p3: XY, p4: XY): XY | null {
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
    if (Math.abs(d) < 1e-9) return null;
    const u = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
    const v = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
    return u > 1e-6 && u < 1 - 1e-6 && v > 1e-6 && v < 1 - 1e-6
        ? [p1[0] + u * (p2[0] - p1[0]), p1[1] + u * (p2[1] - p1[1])] : null;
}
function trimLoops(pts: XY[]): XY[] {
    for (let guard = 0; guard < 60; guard++) {
        let hit: { i: number; j: number; q: XY } | null = null;
        outer: for (let i = 0; i < pts.length; i++)
            for (let j = i + 2; j < pts.length; j++) {
                if (i === 0 && j === pts.length - 1) continue;
                const q = segHit(pts[i], pts[(i + 1) % pts.length],
                    pts[j], pts[(j + 1) % pts.length]);
                if (q) { hit = { i, j, q }; break outer; }
            }
        if (!hit) return pts;
        const a: XY[] = [hit.q, ...pts.slice(hit.i + 1, hit.j + 1)];
        const b: XY[] = [hit.q, ...pts.slice(hit.j + 1), ...pts.slice(0, hit.i + 1)];
        pts = Math.abs(signedArea(a)) >= Math.abs(signedArea(b)) ? a : b;
    }
    return pts;
}
const insidePoly = (q: XY, poly: XY[]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > q[1]) !== (yj > q[1]) &&
            q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};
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

function offsetBleedPath(cutPath: string, B: number, minX: number, maxX: number, maxY: number): string {
    const cut = contourPoints(cutPath);
    const outward = signedArea(cut) > 0 ? 1 : -1;
    const normal = (p1: XY, p2: XY): XY => {
        const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy) || 1;
        return [outward * dy / len, -outward * dx / len];
    };
    let pts: XY[] = [];
    for (let i = 0; i < cut.length; i++) {
        const prev = cut[(i + cut.length - 1) % cut.length], cur = cut[i];
        const next = cut[(i + 1) % cut.length];
        const n1 = normal(prev, cur), n2 = normal(cur, next);
        const mx = n1[0] + n2[0], my = n1[1] + n2[1], ml = Math.hypot(mx, my);
        if (ml < 1e-6) { pts.push([cur[0] + n2[0] * B, cur[1] + n2[1] * B]); continue; }
        const cosHalf = ml / 2, scale = B / Math.max(cosHalf, 0.4);
        if (scale > 2.5 * B) { // sharp corner: bevel
            pts.push([cur[0] + n1[0] * B, cur[1] + n1[1] * B]);
            pts.push([cur[0] + n2[0] * B, cur[1] + n2[1] * B]);
        } else pts.push([cur[0] + mx / ml * scale, cur[1] + my / ml * scale]);
    }
    pts = trimLoops(pts);
    for (let guard = 0; guard < 8; guard++) {
        const kept = pts.filter((q) => !insidePoly(q, cut));
        if (kept.length === pts.length || kept.length < 3) break;
        pts = trimLoops(kept);
    }
    pts = pts.map(([x, y]): XY => [
        Math.max(minX, Math.min(maxX, x)), Math.max(-B, Math.min(maxY, y))]);
    pts = trimLoops(pts.filter((q, j) => j === 0 ||
        Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]) > 0.01));
    return smoothBleedPolygon(pts);
}

export function generateTuck110430(params: BoxParams): DielineResult {
    // All geometry below is mm: convert inch params (L/W/H, thickness and
    // flapSizes, which are stored in the box's unit) at entry. Rounding the
    // converted value to 6dp only removes float epsilon (237/25.4*25.4 =
    // 237.00000000000003), so exact inch equivalents of the mm default hit
    // the same exact-default templates; real inch inputs are not snapped.
    const unitScale = params.unit === 'in' ? 25.4 : 1;
    const toMm = (v: number) => unitScale === 1 ? v : Math.round(v * unitScale * 1e6) / 1e6;
    const L = toMm(params.length), W = Math.min(toMm(params.width), L), H = toMm(params.depth); // W<=L clamp
    const t = toMm(params.thickness);
    const stock = params.measuredEditorStock ?? '';
    const corrugated = stock ? stock.startsWith('corrugated') : t > 0.55;
    const a = t; // allowance = thickness all stocks (C=D1-t, 189 heights)
    // Flap Details values (mm): customer's flapSizes, else Pacdora defaults.
    // Auto-lock mapping (documented, plausible): BY1 diagonal inset (x sqrt2),
    // BT4 diagonal crease extent, BT2 minor-flap flat end, NX notch step,
    // SA clearance, BX1/BR/R root offsets/radii, B1/BT/BT3/BR1/BX2 major-flap
    // taper/notch landmarks shifted by (value - default). Default unchanged.
    const dflt = tuck110430FlapDefaults(L, W, H, t, stock);
    // Standard flap sizes are defaults, not user edits: they must follow
    // L/W/H/thickness (custom white/kraft overall moves with t via C=D1-t),
    // never pin the values from the size/thickness they were saved at.
    const saved: Record<string, number> = {};
    if (!params.flapSizes?.standard)
        for (const [k, v] of Object.entries(params.flapSizes ?? {}))
            if (typeof v === 'number') saved[k] = toMm(v);
    const pick = <K extends keyof Tuck110430FlapDefaults>(k: K): number =>
        typeof saved[k] === 'number' ? saved[k] as number : dflt[k];
    const customPaper = stock === 'white-custom' || stock === 'kraft-custom';
    const bleed = !customPaper && typeof saved.bleed === 'number' ? saved.bleed : dflt.bleed, B = bleed; // saved bleed must not pin custom white/kraft
    const gt = pick('bottleGT'), tip = pick('bottleC'), eTick = pick('bottleE');
    const cr = pick('bottleCR'), cxIn = pick('bottleCX'), yStep = pick('bottleY');
    const b1 = pick('bottleB1'), bt = pick('bottleBT'), by1 = pick('bottleBY1');
    const br1 = pick('bottleBR1'), bx1 = pick('bottleBX1'), bx2 = pick('bottleBX2');
    const bt2 = pick('bottleBT2'), br = pick('bottleBR'), sa = pick('bottleSA');
    const nx = pick('bottleNX'), rRoot = pick('bottleR'), bt3 = pick('bottleBT3');
    const bt4 = pick('bottleBT4'), hinge = pick('bottleD1'), holderDepth = pick('bottleW2');
    // Pacdora zoom (2026-12-29): neck hole is fixed ~dia30 at changed
    // sizes (60sq/189sq/89x50/120x80 inspected; default .ai dia33 exact
    // and kept), 12 slits to the crease circle r3 (~dia52). Cap only where
    // the holder is wide enough for the fixed hole (W>=80); smaller
    // holders keep the W-scaled R1 measured at W50 (11.25).
    const neckFixed = W >= 80 && !(L === 89 && W === 89);
    const r1 = neckFixed ? Math.min(15, pick('bottleR1')) : pick('bottleR1');
    const r2 = pick('bottleR2');
    const r3 = neckFixed ? Math.min(26, pick('bottleR3')) : pick('bottleR3');
    const dust = pick('bottleA'), attS = (W / 89) * (pick('bottleATT') / 5), arS = (W / 89) * (pick('bottleAR') / dflt.bottleAR);
    const diag = by1 * Math.SQRT2;
    const tickStep = yStep; // F/E identical in Pacdora sweep

    // Landmarks (exact at default L89 W89 H237 t0.5). Flaps anchored to
    // the body crease (yTop-a) with their own depths: holder W2+D1,
    // tuck C + main (W-2a), dust A from yTop. Sheet top = tallest flap.
    const rect = L > W; // panels always L,W,L,W; rect flap order tuck/dust/holder/dust, square dust/holder/dust/tuck
    const pw = [L, W, L, W];
    const x1 = pick('glue'), x2 = x1 + pw[0], x3 = x2 + pw[1], x4 = x3 + pw[2];
    const width = x4 + pw[3] - (t >= 0.6 ? 1 : 0.5); // last-panel deduction step (0.5 at t<=0.55, 1.0 at custom t0.6 read 2026-12-29: 371x418.25 at H247; same step as 112031/158230)
    const x5 = width;
    // Liner total = lid (tuck) total in rectangular sizes (Pacdora
    // zoom: return crease 24-25 constant, liner and lid same depth;
    // tuck main crease ~W from body, total W+C-2a). Square sizes keep
    // W2+D1 (default .ai exact, holder taller than tuck there).
    const holderTotal = rect && W >= 80
        ? Math.max(holderDepth + hinge, tip + (W - 2 * a))
        : holderDepth + hinge;
    const tuckTotal = tip + (W - 2 * a);
    const yTop = f(Math.max(holderTotal + a, tuckTotal + a, dust));
    const yBot = f(yTop + (H - a));
    const major = W / 2 + b1; // minor depth + B1: 62.5 default, 42 at W60
    const height = f(yBot + major);
    const holderTop = f(yTop - a - holderTotal);
    const cx = rect ? (x3 + x4) / 2 : (x2 + x3) / 2, cy = holderTop + holderDepth / 2;
    const yDust = yTop - dust;
    const yHolder = yTop - a - hinge;
    const tipY = f(yTop - a - tuckTotal), tuckY = tipY + tip;
    const yMinor = yBot + W / 2;
    const sGlue = 1; // glue taper fixed-absolute (Pacdora), not glue-width scaled
    const neckCx = rect ? (x3 + x4) / 2 : (x2 + x3) / 2;
    const b1Shift = b1 - Math.round(W / 5 * 2) / 2; // custom B1 shift vs size default
    const bt4Crease = W / 2 + (bt4 - dflt.bottleBT4); // diagonal endpoint at major (W) panel centre
    const bt2x = 27.464 + (bt2 - dflt.bottleBT2) * 0.5;

    // Neck hole (r1) + 12 radial slits (r1..r3), same order as .ai template.
    const slitAngles = [-90, -60, -30, 0, 30, 60, 90, 120, 150, 180, 210, 240];
    const holeSlits = slitAngles.map((deg) => {
        const a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
        return `M${f(neckCx + r3 * c)} ${f(cy + r3 * sn)}L${f(neckCx + r1 * c)} ${f(cy + r1 * sn)}`;
    }).join('') + (() => {
        const k = 0.5522847498 * r1;
        return `M${f(neckCx)} ${f(cy - r1)}C${f(neckCx - k)} ${f(cy - r1)} ${f(neckCx - r1)} ${f(cy - k)} ${f(neckCx - r1)} ${f(cy)}C${f(neckCx - r1)} ${f(cy + k)} ${f(neckCx - k)} ${f(cy + r1)} ${f(neckCx)} ${f(cy + r1)}C${f(neckCx + k)} ${f(cy + r1)} ${f(neckCx + r1)} ${f(cy + k)} ${f(neckCx + r1)} ${f(cy)}C${f(neckCx + r1)} ${f(cy - k)} ${f(neckCx + k)} ${f(cy - r1)} ${f(neckCx)} ${f(cy - r1)}`;
    })();


    // Top flap builders by panel interval (xl..xr), start/end (xl,yTop)->(xr,yTop).
    // Square: dustA holder dustB tuck. Rectangular: tuck dustA holder dustB.
    const dustA = (xl: number, xr: number) => `C${f(xl+0.259*2*a)} ${f(yTop)} ${f(xl+0.476*2*a)} ${f(yTop-0.198)} ${f(xl+0.498*2*a)} ${f(yTop-0.456)}L${f(xl+(3.558+0.918*(a-0.5))*attS)} ${f(yDust+4.564*attS)}C${f(xl+3.784*arS)} ${f(yDust+1.982*arS)} ${f(xl+5.947*arS)} ${f(yDust)} ${f(xl+(8.539+0.918*(a-0.5))*arS)} ${f(yDust)}L${f(xr-9.906*arS)} ${f(yDust)}C${f(xr-7.314*attS)} ${f(yDust)} ${f(xr-5.151*attS)} ${f(yDust+1.982*arS)} ${f(xr-4.925*attS)} ${f(yDust+4.564*attS)}L${f(xr-2)} ${f(yTop-2)}L${f(xr-0.332)} ${f(yTop-0.126)}C${f(xr-0.24)} ${f(yTop-0.045)} ${f(xr-0.122)} ${f(yTop)} ${f(xr)} ${f(yTop)}`;
    const dustB = (xl: number, xr: number) => `C${f(xl+0.122)} ${f(yTop)} ${f(xl+0.24)} ${f(yTop-0.045)} ${f(xl+0.332)} ${f(yTop-0.126)}L${f(xl+2)} ${f(yTop-2)}L${f(xl+4.925*attS)} ${f(yDust+4.564*attS)}C${f(xl+5.151*attS)} ${f(yDust+1.982*arS)} ${f(xl+7.314*attS)} ${f(yDust)} ${f(xl+(9.906+0.918*(a-0.5))*arS)} ${f(yDust)}L${f(xr-8.539*arS)} ${f(yDust)}C${f(xr-5.947*arS)} ${f(yDust)} ${f(xr-3.784*arS)} ${f(yDust+1.982*arS)} ${f(xr-3.558*attS)} ${f(yDust+4.564*attS)}L${f(xr-0.498*2*a)} ${f(yTop-0.456)}C${f(xr-0.476*2*a)} ${f(yTop-0.198)} ${f(xr-0.259*2*a)} ${f(yTop)} ${f(xr)} ${f(yTop)}`;
    const holderTopSeg = (xl: number, xr: number) => `C${f(xl+0.133)} ${f(yTop)} ${f(xl+0.26)} ${f(yTop-0.053)} ${f(xl+0.354)} ${f(yTop-0.146)}C${f(xl+0.447)} ${f(yTop-0.24)} ${f(xl+a)} ${f(yTop-0.367)} ${f(xl+a)} ${f(yTop-a)}L${f(xl+bx1)} ${f(yHolder)}L${f(xl+a)} ${f(holderTop)}L${f(xr-r2-a)} ${f(holderTop)}C${f(xr-r2-a)} ${f(holderTop+6.534*r2/15+1.75)} ${f(xr-8.784*r2/15)} ${f(holderTop+r2)} ${f(xr-rRoot)} ${f(holderTop+r2)}L${f(xr-bx1)} ${f(yHolder)}L${f(xr-a)} ${f(yTop-a)}C${f(xr-a)} ${f(yTop-0.224)} ${f(xr-0.276)} ${f(yTop)} ${f(xr)} ${f(yTop)}`;
    const tuckSeg = (xl: number, xr: number, rInset: number) => `C${f(xl+0.276)} ${f(yTop)} ${f(xl+a)} ${f(yTop-0.224)} ${f(xl+a)} ${f(yTop-a)}L${f(xl+a)} ${f(tuckY)}L${f(xl+a+cxIn)} ${f(tuckY-tickStep)}L${f(xl+a+cxIn)} ${f(tipY+cr)}C${f(xl+a+cxIn)} ${f(tipY+4.029*cr/9)} ${f(xl+a+cxIn+4.029*cr/9)} ${f(tipY)} ${f(xl+a+cxIn+cr)} ${f(tipY)}L${f(xr-rInset-cxIn-cr)} ${f(tipY)}C${f(xr-rInset-cxIn-4.029*cr/9)} ${f(tipY)} ${f(xr-rInset-cxIn)} ${f(tipY+4.029*cr/9)} ${f(xr-rInset-cxIn)} ${f(tipY+cr)}L${f(xr-rInset-cxIn)} ${f(tuckY-tickStep)}L${f(xr-rInset)} ${f(tuckY)}L${f(xr-rInset)} ${f(yTop-a)}` + (rInset ? `C${f(xr-a)} ${f(yTop-0.224)} ${f(xr-0.276)} ${f(yTop)} ${f(xr)} ${f(yTop)}` : '');
    const topCut = `M${f(x1)} ${f(yTop)}` + (rect
        ? tuckSeg(x1, x2, a) + dustA(x2, x3) + holderTopSeg(x3, x4) + dustB(x4, x5)
        : dustA(x1, x2) + holderTopSeg(x2, x3) + dustB(x3, x4) + tuckSeg(x4, x5, 0));
    const hx1 = rect ? x3 : x2, hx2 = rect ? x4 : x3; // holder panel
    const tx1 = rect ? x1 : x4, tx2 = rect ? x2 : x5, tInset = rect ? a : 0; // tuck panel

    // Bottom builders, traversed right-to-left, fixed-absolute landmarks,
    // notch apex at panel centre. Rect: major on W panels, minor on L;
    // square: major on panels 1/3, minor on 2/4.
    const majorBottom = (xl: number, xr: number) => { const mw = xr - xl, mc = (xl + xr) / 2, ms = Math.min(1, L / 89);
        // Notch cluster landmarks are fixed-absolute; clamp x monotonic
        // (right-to-left) so narrow W panels merge instead of self-crossing.
        const rFlat = Math.max(mc + 2, xr - (21.517 + b1Shift) * ms);
        const rCurve = Math.min(rFlat - 1, Math.max(mc + 1, xr - 24.581 * ms));
        const apex = Math.min(rCurve, mc + 0.383 - (bx2 - 8));
        const lDiag = Math.min(mc - 0.5, xl + bt2x * ms);
        const lFlat = Math.min(lDiag - 2.828, xl + 24.636 * ms);
        return `C${f(xr-0.133)} ${f(yBot)} ${f(xr-0.26)} ${f(yBot+0.053)} ${f(xr-0.354)} ${f(yBot+0.146)}L${f(xr-diag)} ${f(yBot+diag)}L${f(xr-0.5)} ${f(yBot+(10.814+bt3-5))}L${f(xr-(4.703+bt-5)*ms)} ${f(height-3.651)}C${f(xr-4.883*ms)} ${f(height-1.585)} ${f(xr-6.613*ms)} ${f(height)} ${f(xr-(8.687+br1-4)*ms)} ${f(height)}L${f(rFlat)} ${f(height)}C${f(rFlat-1.182)} ${f(height)} ${f(rCurve+0.76)} ${f(height-0.523)} ${f(rCurve)} ${f(height-1.429)}L${f(apex)} ${f(yMinor+0.179)}C${f(mc+0.288)} ${f(yMinor+0.065)} ${f(mc+0.148)} ${f(yMinor)} ${f(mc+(bt4-dflt.bottleBT4))} ${f(yMinor)}C${f(mc-0.133)} ${f(yMinor)} ${f(mc-0.26)} ${f(yMinor+0.053)} ${f(mc-0.354)} ${f(yMinor+0.146)}L${f(lDiag)} ${f(height-1.172)}C${f(lDiag-0.75)} ${f(height-0.421)} ${f(lFlat+1.061)} ${f(height)} ${f(lFlat)} ${f(height)}L${f(xl+(9.592+b1Shift*0.5)*ms)} ${f(height)}C${f(xl+7.518*ms)} ${f(height)} ${f(xl+5.788*ms)} ${f(height-1.585)} ${f(xl+5.607*ms)} ${f(height-3.651)}L${f(xl+0.498*2*a)} ${f(yBot+0.456)}C${f(xl+0.476*2*a)} ${f(yBot+0.198)} ${f(xl+0.259*2*a)} ${f(yBot)} ${f(xl)} ${f(yBot)}`; };
    const minorMid = (xl: number, xr: number) => { const c = (xl + xr) / 2, ms = (xr-xl)/Math.max(W,89); return `C${f(xr-0.276)} ${f(yBot)} ${f(xr-a)} ${f(yBot+0.224)} ${f(xr-a)} ${f(yBot+a)}C${f(xr-a)} ${f(yMinor-19.699)} ${f(c+24.301*ms)} ${f(yMinor)} ${f(c)} ${f(yMinor)}L${f(c-16.21*ms)} ${f(yMinor)}C${f(c-17.639*ms)} ${f(yMinor)} ${f(c-18.959*ms)} ${f(yMinor-0.762)} ${f(c-19.674*ms)} ${f(yMinor-nx)}L${f(xl+0.433*br/0.5)} ${f(yBot+sa)}C${f(xl+0.344)} ${f(yBot+0.095)} ${f(xl+0.179)} ${f(yBot)} ${f(xl)} ${f(yBot)}`; };
    const minorEnd = (xl: number, xr: number) => { const c = (xl + xr) / 2, ms = (xr-xl)/Math.max(W,89); return `L${f(xr)} ${f(yBot+a)}C${f(xr)} ${f(yMinor-19.699)} ${f(xr-19.699*ms)} ${f(yMinor)} ${f(c + 0.25)} ${f(yMinor)}L${f(c-16.21*ms)} ${f(yMinor)}C${f(c-17.639*ms)} ${f(yMinor)} ${f(c-18.959*ms)} ${f(yMinor-0.762)} ${f(c-19.674*ms)} ${f(yMinor-nx)}L${f(xl+0.433*br/0.5)} ${f(yBot+sa)}C${f(xl+0.344)} ${f(yBot+0.095)} ${f(xl+0.179)} ${f(yBot)} ${f(xl)} ${f(yBot)}`; };
    const glueSeg = `C${f(7.163*(gt+6)/16)} ${f(yBot)} 0 ${f(yBot-7.163*(gt+6)/16)} 0 ${f(yBot-(gt+6))}L0.0 ${f(yTop+(gt-7.179))}L${f(x1)} ${f(yTop)}Z`;
    const bottomCut = `L${f(x5)} ${f(yBot)}` + (rect
        ? majorBottom(x4, x5) + minorMid(x3, x4) + majorBottom(x2, x3) + minorEnd(x1, x2)
        : minorEnd(x4, x5) + majorBottom(x3, x4) + minorMid(x2, x3) + majorBottom(x1, x2)) + glueSeg + holeSlits;
    // Exact .ai cut contour + 12 radial slits + neck hole (landmark template)

    const cutPath = topCut + bottomCut;

    // Exact .ai straight creases (per-panel segments, 0.5 offsets, tuck
    // crease, auto-lock diagonals, tuck ticks) + crease circle radius r3
    // (26.5 at default) as four true cubic arcs -- the .ai flattens it
    // into 132 straight segments, which renders as a polygon, not a
    // circle. Same centre/radius/start point (top) and direction.
    const ck = 0.5522847498 * r3;
    const creaseCircle = [`M${f(neckCx)} ${f(cy - r3)}`
        + `C${f(neckCx + ck)} ${f(cy - r3)} ${f(neckCx + r3)} ${f(cy - ck)} ${f(neckCx + r3)} ${f(cy)}`
        + `C${f(neckCx + r3)} ${f(cy + ck)} ${f(neckCx + ck)} ${f(cy + r3)} ${f(neckCx)} ${f(cy + r3)}`
        + `C${f(neckCx - ck)} ${f(cy + r3)} ${f(neckCx - r3)} ${f(cy + ck)} ${f(neckCx - r3)} ${f(cy)}`
        + `C${f(neckCx - r3)} ${f(cy - ck)} ${f(neckCx - ck)} ${f(cy - r3)} ${f(neckCx)} ${f(cy - r3)}`];
    const creases = [
        rect ? `M${f(tx1+a)} ${f(yTop-a)}L${f(tx2-tInset)} ${f(yTop-a)}` : `M${f(x1)} ${f(yTop)}L${f(x2)} ${f(yTop)}`,
        `M${f(x2)} ${f(yTop)}L${f(x2)} ${f(yBot)}`,
        `M${f(x2)} ${f(yBot)}L${f(x1)} ${f(yBot)}`,
        `M${f(x1)} ${f(yBot)}L${f(x1)} ${f(yTop)}`,
        `M${f(hx1+a)} ${f(yTop-a)}L${f(hx2-a)} ${f(yTop-a)}`,
        `M${f(x3)} ${f(yTop)}L${f(x3)} ${f(yBot)}`,
        `M${f(x3)} ${f(yBot)}L${f(x2)} ${f(yBot)}`,
        rect ? `M${f(x2)} ${f(yTop)}L${f(x3)} ${f(yTop)}` : `M${f(x3)} ${f(yTop)}L${f(x4)} ${f(yTop)}`,
        `M${f(x4)} ${f(yTop)}L${f(x4)} ${f(yBot)}`,
        `M${f(x4)} ${f(yBot)}L${f(x3)} ${f(yBot)}`,
        rect ? `M${f(x4)} ${f(yTop)}L${f(x5)} ${f(yTop)}` : `M${f(x4+a)} ${f(yTop-a)}L${f(x5)} ${f(yTop-a)}`,
        `M${f(x5)} ${f(yBot)}L${f(x4)} ${f(yBot)}`,
        `M${f(hx1+a)} ${f(yHolder)}L${f(hx2-bx1)} ${f(yHolder)}`,
        `M${f(tx1+a)} ${f(tuckY)}L${f(tx2-tInset)} ${f(tuckY)}`,
        rect ? `M${f(x3-diag)} ${f(yBot+diag)}L${f(x2+bt4Crease)} ${f(yMinor)}` : `M${f(x2-diag)} ${f(yBot+diag)}L${f(x1+bt4Crease)} ${f(yMinor)}`,
        rect ? `M${f(x5-diag)} ${f(yBot+diag)}L${f(x4+bt4Crease)} ${f(yMinor)}` : `M${f(x4-diag)} ${f(yBot+diag)}L${f(x3+bt4Crease)} ${f(yMinor)}`,
        `M${f(tx1+a+cxIn)} ${f(tuckY-tickStep)}L${f(tx1+a+cxIn+eTick)} ${f(tuckY-tickStep)}`,
        `M${f(tx2-tInset-cxIn)} ${f(tuckY-tickStep)}L${f(tx2-tInset-cxIn-eTick)} ${f(tuckY-tickStep)}`,
        ...creaseCircle,
    ];

    // Bleed: paper 3mm exact template below; flute 5mm true-offset template
    // transcribed from Pacdora N/F/E .ai (67 segments, glue x11, tip tipY-5,
    // dust bleed merged straight across, holder bleed x2-4..x3+4). Offsets
    // u(n,f) interpolate allowance a between measured N a=1 and F/E a=1.2;
    // E differs from F only in tuck-tick bleed y (eAdj). Exact at N/F/E.
    const u = (n: number, fv: number) => n + (fv - n) * (a - 1) / 0.2;
    const cxD = cxIn - (a <= 1 ? 0.8 * a : 0.8 + (a - 1));
    const eAdj1 = stock === 'corrugated-e' ? -0.051 : 0;
    const eAdj2 = stock === 'corrugated-e' ? 0.148 : 0;
    const bleedFlute = `M${f(x1+u(-0.964,-0.781))} ${f(yDust+4.128)}L${f(x1+u(-3.665,-3.482))} ${f(yTop-B)}L${f(x1-B)} ${f(yTop-B)}L${f(x1-B)} ${f(yBot+B)}L${f(x1+u(-3.665,-3.482))} ${f(yBot+B)}L${f(x1+u(1.084,1.267))} ${f(height-3.216)}C${f(x1+u(1.287,1.471))} ${f(height-0.891)} ${f(x1+u(2.249,2.432))} ${f(height+1.059)} ${f(x1+u(3.969,4.153))} ${f(height+2.636)}C${f(x1+u(5.69,5.873))} ${f(height+4.212)} ${f(x1+u(7.716,7.9))} ${f(height+B)} ${f(x1+u(10.05,10.233))} ${f(height+B)}L${f(x1+u(24.429,24.346))} ${f(height+B)}C${f(x1+u(26.914,26.831))} ${f(height+B)} ${f(x1+u(29.036,28.953))} ${f(height+4.121)} ${f(x1+u(30.793,30.71))} ${f(height+2.364)}L${f(x2+u(-44.274,-44.288))} ${f(yMinor+u(6.431,6.362))}L${f(x2+u(-27.908,-27.839))} ${f(height+2.164)}C${f(x2+u(-26.161,-26.093))} ${f(height+4.055)} ${f(x2+u(-23.975,-23.906))} ${f(height+B)} ${f(x2+u(-21.347,-21.279))} ${f(height+B)}L${f(x2+u(-8.687,-8.796))} ${f(height+B)}C${f(x2+u(-6.354,-6.463))} ${f(height+B)} ${f(x2+u(-4.327,-4.436))} ${f(height+4.212)} ${f(x2+u(-2.607,-2.716))} ${f(height+2.636)}C${f(x2+u(-0.887,-0.995))} ${f(height+1.059)} ${f(x2+u(0.075,-0.034))} ${f(height-0.891)} ${f(x2+u(0.278,0.17))} ${f(height-3.216)}L${f(x2+u(4.062,3.983))} ${f(yBot+u(16.036,15.699))}L${f(x2+u(20.785,20.9))} ${f(yMinor+0.5)}C${f(cx+u(-21.983,-21.868))} ${f(yMinor+3.5)} ${f(cx+u(-19.385,-19.27))} ${f(yMinor+B)} ${f(cx+u(-15.921,-15.806))} ${f(yMinor+B)}L${f(cx)} ${f(yMinor+B)}C${f(cx+u(13.393,13.338))} ${f(yMinor+B)} ${f(x3+u(-19.676,-19.778))} ${f(yMinor+u(0.265,0.284))} ${f(x3+u(-10.205,-10.347))} ${f(yMinor+u(-9.205,-9.147))}C${f(x3+u(-6.867,-6.856))} ${f(yMinor+u(-12.544,-12.637))} ${f(x3+u(-4.117,-4.012))} ${f(yMinor+u(-16.126,-16.395))} ${f(x3+u(-1.955,-1.813))} ${f(yMinor+u(-19.952,-20.421))}L${f(x3+u(1.084,1.267))} ${f(height-3.216)}C${f(x3+u(1.287,1.471))} ${f(height-0.891)} ${f(x3+u(2.249,2.432))} ${f(height+1.059)} ${f(x3+u(3.969,4.153))} ${f(height+2.636)}C${f(x3+u(5.69,5.873))} ${f(height+4.212)} ${f(x3+u(7.716,7.9))} ${f(height+B)} ${f(x3+u(10.05,10.233))} ${f(height+B)}L${f(x3+u(24.429,24.346))} ${f(height+B)}C${f(x3+u(26.914,26.831))} ${f(height+B)} ${f(x3+u(29.036,28.953))} ${f(height+4.121)} ${f(x3+u(30.793,30.71))} ${f(height+2.364)}L${f(x4+u(-44.274,-44.288))} ${f(yMinor+u(6.431,6.362))}L${f(x4+u(-27.908,-27.839))} ${f(height+2.164)}C${f(x4+u(-26.161,-26.093))} ${f(height+4.055)} ${f(x4+u(-23.975,-23.906))} ${f(height+B)} ${f(x4+u(-21.347,-21.279))} ${f(height+B)}L${f(x4+u(-8.687,-8.796))} ${f(height+B)}C${f(x4+u(-6.354,-6.463))} ${f(height+B)} ${f(x4+u(-4.327,-4.436))} ${f(height+4.212)} ${f(x4+u(-2.607,-2.716))} ${f(height+2.636)}C${f(x4+u(-0.887,-0.995))} ${f(height+1.059)} ${f(x4+u(0.075,-0.034))} ${f(height-0.891)} ${f(x4+u(0.278,0.17))} ${f(height-3.216)}L${f(x4+u(4.062,3.983))} ${f(yBot+u(16.036,15.699))}L${f(x4+u(20.785,20.9))} ${f(yMinor+0.5)}C${f(x4+u(22.517,22.632))} ${f(yMinor+3.5)} ${f(x4+u(25.115,25.23))} ${f(yMinor+B)} ${f(x4+u(28.579,28.694))} ${f(yMinor+B)}L${f(x5+u(-43.5,-43.3))} ${f(yMinor+B)}C${f(x5+u(-30.107,-29.962))} ${f(yMinor+B)} ${f(x5+u(-18.676,-18.578))} ${f(yMinor+u(0.265,0.284))} ${f(x5+u(-9.205,-9.147))} ${f(yMinor+u(-9.205,-9.147))}C${f(x5+u(0.265,0.284))} ${f(yMinor+u(-18.676,-18.578))} ${f(x5+B)} ${f(yBot+u(14.393,14.538))} ${f(x5+B)} ${f(yBot+u(1,1.2))}L${f(x5+B)} ${f(tipY+u(17.22,17.213)+eAdj1)}L${f(x5+u(4.2,4)-cxD)} ${f(tipY+u(14.72,14.114)+eAdj2)}L${f(x5+u(4.2,4)-cxD)} ${f(tipY+9)}C${f(x5+u(4.2,4)-cxD)} ${f(tipY+5.134)} ${f(x5+u(2.833,2.633))} ${f(tipY+1.834)} ${f(x5+u(0.1,-0.101))} ${f(tipY+u(-0.9,-0.899))}C${f(x5+u(-2.634,-2.834))} ${f(u(-0.883,-0.483))} ${f(x5+u(-5.934,-6.134))} ${f(u(-2.25,-1.85))} ${f(x5+u(-9.8,-10))} ${f(u(-2.25,-1.85))}L${f(x4+u(10.8,11.2))} ${f(u(-2.25,-1.85))}C${f(x4+u(6.934,7.334))} ${f(u(-2.25,-1.85))} ${f(x4+u(3.634,4.034))} ${f(u(-0.883,-0.483))} ${f(x4+u(0.901,1.301))} ${f(tipY+u(-0.9,-0.899))}C${f(x4+u(-1.833,-1.433))} ${f(tipY+1.834)} ${f(x4+u(-3.2,-2.8)+cxD)} ${f(tipY+5.134)} ${f(x4+u(-3.2,-2.8)+cxD)} ${f(tipY+9)}L${f(x4+u(-3.2,-2.8)+cxD)} ${f(tipY+u(14.72,14.114)+eAdj2)}L${f(x4+u(-4,-3.8))} ${f(tipY+u(17.22,17.213)+eAdj1)}L${f(x4+u(-4,-3.8))} ${f(yDust+u(-3.681,-3.444))}C${f(x4+u(-5.495,-5.392))} ${f(yDust+u(-4.56,-4.481))} ${f(x4+u(-7.161,-7.185))} ${f(yDust-B)} ${f(x4+u(-8.998,-9.181))} ${f(yDust-B)}L${f(x3+10.819*arS)} ${f(yDust-B)}C${f(x3+8.226)} ${f(yDust-B)} ${f(x3+5.974)} ${f(yDust-4.124)} ${f(x3+4.063)} ${f(yDust-2.373)}C${f(x3+u(4.042,3.973))} ${f(yDust+u(-2.354,-2.291))} ${f(x3+u(4.021,3.886))} ${f(yDust+u(-2.334,-2.208))} ${f(x3+u(4,3.8))} ${f(yDust+u(-2.315,-2.124))}L${f(x3+u(4,3.8))} ${f(tipY+u(7.25,6.85))}L${f(x3+u(-1,-1.2))} ${f(tipY+u(7.25,6.85))}C${f(x3+u(-3.761,-3.961))} ${f(tipY+u(7.25,6.85))} ${f(x3+u(-6.118,-6.318))} ${f(tipY+u(6.274,5.874))} ${f(x3+u(-8.071,-8.271))} ${f(tipY+u(4.321,3.921))}C${f(x3+u(-10.024,-10.224))} ${f(tipY+u(2.368,1.968))} ${f(x3+u(-11,-11.2))} ${f(tipY+u(0.011,-0.389))} ${f(x3+u(-11,-11.2))} ${f(0.0)}L${f(x3+u(-11,-11.2))} ${f(-5.0)}L${f(x2+u(-4,-3.8))} ${f(-5.0)}L${f(x2+u(-4,-3.8))} ${f(yDust+u(-2.315,-2.124))}C${f(x2+u(-4.021,-3.886))} ${f(yDust+u(-2.334,-2.208))} ${f(x2+u(-4.042,-3.973))} ${f(yDust+u(-2.354,-2.291))} ${f(x2-4.063)} ${f(yDust-2.373)}C${f(x2-5.974)} ${f(yDust-4.124)} ${f(x2-8.226)} ${f(yDust-B)} ${f(x2-10.819*arS)} ${f(yDust-B)}L${f(x1+u(8.998,9.181))} ${f(yDust-B)}C${f(x1+u(6.405,6.588))} ${f(yDust-B)} ${f(x1+u(4.153,4.336))} ${f(yDust-4.124)} ${f(x1+u(2.242,2.425))} ${f(yDust-2.373)}C${f(x1+u(0.33,0.513))} ${f(yDust-0.621)} ${f(x1+u(-0.738,-0.555))} ${f(yDust+1.546)} ${f(x1+u(-0.964,-0.781))} ${f(yDust+4.128)}Z`;
    const bleedPaper = `M${f(x1+0.57)} ${f(yDust+4.303)}L${f(x1-(B-0.709))} ${f(yTop-B)}L${f(x1-B)} ${f(yTop-B)}L${f(x1-B)} ${f(yBot+B)}L${f(x1-(B-0.709))} ${f(yBot+B)}L${f(x1+2.618)} ${f(height-3.39)}C${f(x1+2.776)} ${f(height-1.582)} ${f(x1+3.524)} ${f(height-0.065)} ${f(x1+4.862)} ${f(height+1.161)}C${f(x1+6.2)} ${f(height+2.387)} ${f(x1+7.777)} ${f(height+B)} ${f(x1+9.592+b1Shift*0.5)} ${f(height+B)}L${f(x1+24.636)} ${f(height+B)}C${f(x1+26.569)} ${f(height+B)} ${f(x1+28.219)} ${f(height+2.317)} ${f(x1+29.586)} ${f(height+0.95)}L${f(x2-44.357)} ${f(yMinor+3.893)}L${f(x2-26.688)} ${f(height+0.719)}C${f(x2-25.319)} ${f(height+2.24)} ${f(x2-23.595)} ${f(height+B)} ${f(x2-(21.517+b1Shift))} ${f(height+B)}L${f(x2-(8.687+br1-4))} ${f(height+B)}C${f(x2-6.873)} ${f(height+B)} ${f(x2-5.296)} ${f(height+2.387)} ${f(x2-3.958)} ${f(height+1.161)}C${f(x2-2.62)} ${f(height-0.065)} ${f(x2-1.872)} ${f(height-1.582)} ${f(x2-1.714)} ${f(height-3.39)}L${f(x2+2.585)} ${f(yBot+9.977)}L${f(x2+22.228)} ${f(yMinor-0.5)}C${f(cx-20.925)} ${f(yMinor+1.833)} ${f(cx-18.904)} ${f(yMinor+B)} ${f(cx-16.21)} ${f(yMinor+B)}L${f(cx)} ${f(yMinor+B)}C${f(cx+12.979)} ${f(yMinor+B)} ${f(x3-20.443)} ${f(yMinor-1.589)} ${f(x3-11.266)} ${f(yMinor-10.766)}C${f(x3-6.672)} ${f(yMinor-15.36)} ${f(x3-3.227)} ${f(yMinor-20.431)} ${f(x3-0.933)} ${f(yBot+18.522)}L${f(x3+2.618)} ${f(height-3.39)}C${f(x3+2.776)} ${f(height-1.582)} ${f(x3+3.524)} ${f(height-0.065)} ${f(x3+4.862)} ${f(height+1.161)}C${f(x3+6.2)} ${f(height+2.387)} ${f(x3+7.777)} ${f(height+B)} ${f(x3+9.592+b1Shift*0.5)} ${f(height+B)}L${f(x3+24.636)} ${f(height+B)}C${f(x3+26.569)} ${f(height+B)} ${f(x3+28.219)} ${f(height+2.317)} ${f(x3+29.586)} ${f(height+0.95)}L${f(x4-44.357)} ${f(yMinor+3.893)}L${f(x4-26.688)} ${f(height+0.719)}C${f(x4-25.319)} ${f(height+2.24)} ${f(x4-23.595)} ${f(height+B)} ${f(x4-(21.517+b1Shift))} ${f(height+B)}L${f(x4-(8.687+br1-4))} ${f(height+B)}C${f(x4-6.873)} ${f(height+B)} ${f(x4-5.296)} ${f(height+2.387)} ${f(x4-3.958)} ${f(height+1.161)}C${f(x4-2.62)} ${f(height-0.065)} ${f(x4-1.872)} ${f(height-1.582)} ${f(x4-1.714)} ${f(height-3.39)}L${f(x4+2.585)} ${f(yBot+9.977)}L${f(x4+22.228)} ${f(yMinor-0.5)}C${f(x4+23.575)} ${f(yMinor+1.833)} ${f(x4+25.596)} ${f(yMinor+B)} ${f((x4+x5)/2-16.21)} ${f(yMinor+B)}L${f((x4+x5)/2+0.25)} ${f(yMinor+B)}C${f(x5-31.021)} ${f(yMinor+B)} ${f(x5-19.943)} ${f(yMinor-1.589)} ${f(x5-10.766)} ${f(yMinor-10.766)}C${f(x5-1.589)} ${f(yMinor-19.943)} ${f(x5+B)} ${f(yBot+13.479)} ${f(x5+B)} ${f(yBot+a)}L${f(x5+B)} ${f(tuckY-0.393)}L${f(x5-cxIn+B)} ${f(tuckY-1.893)}L${f(x5-cxIn+B)} ${f(tipY+cr)}C${f(x5-cxIn+B)} ${f(tipY+5.686)} ${f(x5+1.428)} ${f(tipY+2.858)} ${f(x5-0.915)} ${f(tipY+0.515)}C${f(x5-3.258)} -0.078 ${f(x5-6.086)} ${f(tipY-B)} ${f(x5-cxIn-cr)} ${f(tipY-B)}L${f(x4+a+cxIn+cr)} ${f(tipY-B)}C${f(x4+6.586)} ${f(tipY-B)} ${f(x4+3.758)} -0.078 ${f(x4+1.415)} ${f(tipY+0.515)}C${f(x4-0.928)} ${f(tipY+2.858)} ${f(x4+a+cxIn-B)} ${f(tipY+5.686)} ${f(x4+a+cxIn-B)} ${f(tipY+cr)}L${f(x4+a+cxIn-B)} ${f(tuckY-1.893)}L${f(x4+a-B)} ${f(tuckY-0.393)}L${f(x4+a-B)} ${f(yDust-0.254)}C${f(x4-2.697)} ${f(yDust-0.476)} ${f(x4-2.908)} ${f(yDust-0.691)} ${f(x4-3.135)} ${f(yDust-0.898)}C${f(x4-4.664)} ${f(yDust-2.299)} ${f(x4-6.465)} ${f(yDust-B)} ${f(x4-8.539*arS)} ${f(yDust-B)}L${f(x3+(9.906+0.918*(a-0.5))*arS)} ${f(yDust-B)}C${f(x3+7.832)} ${f(yDust-B)} ${f(x3+6.031)} ${f(yDust-2.299)} ${f(x3+4.502)} ${f(yDust-0.898)}C${f(x3+3.6)} ${f(yDust-0.072)} ${f(x3+2.933)} ${f(yDust+0.869)} ${f(x3-a+B)} ${f(yDust+1.927)}L${f(x3-a+B)} ${f(tuckY-7.75)}L${f(x3-a)} ${f(tuckY-7.75)}C${f(x3-3.814)} ${f(tuckY-7.75)} ${f(x3-6.642)} ${f(tuckY-8.922)} ${f(x3-8.985)} ${f(tipY+6.735)}C${f(x3-11.328)} ${f(tipY+4.392)} ${f(x3-15-a+B)} ${f(tipY+1.564)} ${f(x3-15-a+B)} 0L${f(x3-15-a+B)} ${B===3?'-3.0':f(-B)}L${f(x2+a-B)} ${B===3?'-3.0':f(-B)}L${f(x2+a-B)} ${f(yDust+1.927)}C${f(x2-2.933)} ${f(yDust+0.869)} ${f(x2-3.6)} ${f(yDust-0.072)} ${f(x2-4.501)} ${f(yDust-0.898)}C${f(x2-6.031)} ${f(yDust-2.299)} ${f(x2-7.832)} ${f(yDust-B)} ${f(x2-9.906*arS)} ${f(yDust-B)}L${f(x1+(8.539+0.918*(a-0.5))*arS)} ${f(yDust-B)}C${f(x1+6.465)} ${f(yDust-B)} ${f(x1+4.664)} ${f(yDust-2.299)} ${f(x1+3.135)} ${f(yDust-0.898)}C${f(x1+1.606)} ${f(yDust+0.503)} ${f(x1+0.751)} ${f(yDust+2.237)} ${f(x1+0.57)} ${f(yDust+4.303)}Z`;
    const exactDefault = L === 89 && W === 89 && H === 237 &&
        Object.keys(saved).length === 0 &&
        (corrugated ? t >= 1 && t <= 1.2 : B === 3); // paper template for 350g + custom white/kraft at any t
    const bleedPath = exactDefault
        ? (corrugated ? bleedFlute : bleedPaper)
        : offsetBleedPath(cutPath, B, x1 - B, width + B, height + B);

    // --- 3D panels: 4-wall tube + top/bottom flaps ---
    const wall = (id: string, name: string, xa: number, xb: number,
        parentId: string | undefined, foldAngle: number): Panel => ({
        id, name, polygon: rectPts(xa, yTop, xb - xa, H - a),
        parentId, hinge: parentId ? { a: pt(xa, yTop), b: pt(xa, yBot) } : undefined,
        foldAngle, side: 'outside',
    } as Panel);
    const flap = (id: string, name: string, xa: number, xb: number, ya: number, yb: number,
        parentId: string, foldAngle: number): Panel => ({
        id, name, polygon: rectPts(xa, ya, xb - xa, yb - ya),
        parentId, hinge: { a: pt(xa, ya > yTop ? yBot : yTop), b: pt(xb, ya > yTop ? yBot : yTop) },
        foldAngle, side: 'outside',
    } as Panel);
    // Panel polygons follow the actual cut contour (not bounding rectangles).
    const poly = (...pts: [number, number][]): Pt[] => pts.map(([x, y]) => pt(x, y));
    const dustPoly = (xa: number, xb: number): Pt[] => poly(
        [xa, yTop], [xa + 0.498, yTop - 0.456], [xa + 3.558 * attS, yDust + 4.564 * attS], [xa + 5.5 * arS, yDust + 0.8 * arS],
        [xa + 8.539 * arS, yDust], [xb - 9.906 * arS, yDust], [xb - 6.5 * arS, yDust + 0.8 * arS], [xb - 4.925 * attS, yDust + 4.564 * attS],
        [xb - 2, yTop - 2], [xb - 0.332, yTop - 0.126], [xb, yTop]);
    const dustPolyR = (xa: number, xb: number): Pt[] => poly(
        [xa, yTop], [xa + 0.332, yTop - 0.126], [xa + 2, yTop - 2], [xa + 4.925 * attS, yDust + 4.564 * attS],
        [xa + 6.5 * arS, yDust + 0.8 * arS], [xa + 9.906 * arS, yDust], [xb - 8.539 * arS, yDust], [xb - 5.5 * arS, yDust + 0.8 * arS],
        [xb - 3.558 * attS, yDust + 4.564 * attS], [xb - 0.498, yTop - 0.456], [xb, yTop]);
    const majorPoly = (xa: number, xb: number): Pt[] => poly(
        [xa, yBot], [xa + 0.498, yBot + 0.456], [xa + 5.607, height - 3.651],
        [xa + 6.5, height - 0.8],
        [xa + 9.592, height], [xa + 24.636, height], [xa + bt2x, height - 1.172],
        [Math.max((xa+xb)/2, xb - 44.117), yMinor + 0.179], [Math.max((xa+xb)/2 + 1, xb - 24.581), height - 1.429],
        [Math.max((xa+xb)/2 + 2, xb - 21.517), height],
        [xb - 8.687, height], [xb - 5.5, height - 0.8],
        [xb - 4.703, height - 3.651],
        [xb - 0.5, yBot + 10.814], [xb - diag, yBot + diag], [xb - 0.354, yBot + 0.146], [xb, yBot]);
    const panels: Panel[] = [
        wall('wall-1', rect ? 'Front (tuck)' : 'Front', x1, x2, undefined, 0),
        wall('wall-2', rect ? 'Side' : 'Side (holder)', x2, x3, 'wall-1', 90),
        wall('wall-3', rect ? 'Back (holder)' : 'Back', x3, x4, 'wall-2', 90),
        wall('wall-4', rect ? 'Side' : 'Side (tuck)', x4, x5, 'wall-3', 90),
        { id: 'glue', name: 'Glue flap',
          polygon: poly([x1, yTop], [0, yTop + (gt - 7.179) * sGlue], [0, yBot - (gt + 6) * sGlue], [1.5 * sGlue, yBot - 7 * sGlue], [5 * sGlue, yBot - 1.5 * sGlue], [x1, yBot]),
          parentId: 'wall-1', hinge: { a: pt(x1, yTop), b: pt(x1, yBot) }, foldAngle: 90, side: 'outside' } as Panel,
        rect ? { ...flap('dust-2', 'Dust flap', x2, x3, yDust, yTop, 'wall-2', 90), polygon: dustPoly(x2, x3) }
            : { ...flap('dust-1', 'Dust flap', x1, x2, yDust, yTop, 'wall-1', 90), polygon: dustPoly(x1, x2) },
        { ...flap('holder', 'Neck holder', hx1 + a, hx2 - a, holderTop, yTop, rect ? 'wall-3' : 'wall-2', 90),
          polygon: poly([hx1 + a, yTop - a], [hx1 + a, holderTop], [hx2 - r2 - a, holderTop], [hx2 - 8, holderTop + r2 * 0.6],
              [hx2 - 2, holderTop + r2], [hx2 - a, yHolder], [hx2 - a, yTop - a]),
          holes: [Array.from({ length: 24 }, (_, i) => {
              const a = (i * 2 * Math.PI) / 24;
              return pt(neckCx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
          })],
          slits: Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6 - Math.PI / 2;
              return { a: pt(neckCx + r1 * Math.cos(a), cy + r1 * Math.sin(a)),
                       b: pt(neckCx + r3 * Math.cos(a), cy + r3 * Math.sin(a)) };
          }) } as Panel,
        rect ? { ...flap('dust-4', 'Dust flap', x4, x5, yDust, yTop, 'wall-4', 90), polygon: dustPolyR(x4, x5) }
            : { ...flap('dust-3', 'Dust flap', x3, x4, yDust, yTop, 'wall-3', 90), polygon: dustPolyR(x3, x4) },
        { ...flap('tuck', 'Tuck flap', tx1, tx2, tipY, yTop, rect ? 'wall-1' : 'wall-4', 90),
          polygon: poly([tx1 + a, yTop - a], [tx1 + a, tuckY], [tx1 + a + cxIn, tuckY - tickStep], [tx1 + a + cxIn, tipY + cr],
              [tx1 + 2.5, tipY + 2.5], [tx1 + a + cxIn + cr, tipY], [tx2 - tInset - cxIn - cr, tipY], [tx2 - tInset - 2.5, tipY + 2.5],
              [tx2 - tInset - cxIn, tipY + cr], [tx2 - tInset - cxIn, tuckY - tickStep], [tx2 - tInset, tuckY], [tx2 - tInset, yTop - a]) },
        rect ? { ...flap('bottom-minor-1', 'Auto-lock minor', x1, x2, yBot, yMinor, 'wall-1', 90), polygon: poly([x1, yBot], [x1 + 0.433, yBot + 0.25], [(x1+x2)/2 - 19.674, yMinor - 2], [(x1+x2)/2 - 16.21, yMinor], [(x1+x2)/2 + 0.25, yMinor], [x2 - 10, yMinor - 6], [x2, yBot + a], [x2, yBot]) }
            : { ...flap('bottom-major-1', 'Auto-lock major', x1, x2, yBot, height, 'wall-1', 90), polygon: majorPoly(x1, x2) },
        rect ? { ...flap('bottom-major-2', 'Auto-lock major', x2, x3, yBot, height, 'wall-2', 90), polygon: majorPoly(x2, x3) }
            : { ...flap('bottom-minor-2', 'Auto-lock minor', x2, x3, yBot, yMinor, 'wall-2', 90),
          polygon: poly([x2, yBot], [x2 + 0.433, yBot + 0.25], [cx - 19.674, yMinor - 2], [cx - 16.21, yMinor],
              [cx, yMinor], [x3 - 20.199, yMinor], [x3 - 5, yMinor - 8], [x3 - a, yBot + a], [x3, yBot]) },
        rect ? { ...flap('bottom-minor-3', 'Auto-lock minor', x3, x4, yBot, yMinor, 'wall-3', 90), polygon: poly([x3, yBot], [x3 + 0.433, yBot + 0.25], [cx - 19.674, yMinor - 2], [cx - 16.21, yMinor], [cx, yMinor], [cx + 24.301, yMinor], [x4 - 5, yMinor - 8], [x4 - a, yBot + a], [x4, yBot]) }
            : { ...flap('bottom-major-3', 'Auto-lock major', x3, x4, yBot, height, 'wall-3', 90), polygon: majorPoly(x3, x4) },
        rect ? { ...flap('bottom-major-4', 'Auto-lock major', x4, x5, yBot, height, 'wall-4', 90), polygon: majorPoly(x4, x5) }
            : { ...flap('bottom-minor-4', 'Auto-lock minor', x4, x5, yBot, yMinor, 'wall-4', 90),
          polygon: poly([x4, yBot], [x4 + 0.433, yBot + 0.25], [(x4+x5)/2 - 19.674, yMinor - 2], [(x4+x5)/2 - 16.21, yMinor],
              [(x4+x5)/2 + 0.25, yMinor], [x5 - 10, yMinor - 6], [x5, yBot + a], [x5, yBot]) },
    ];
    // Uniform positive winding (y-down) for every panel, as on the
    // reference boxes: glue/bottom polygons above are listed the other
    // way round, and a panel wound against the rest reads as already
    // flipped, so the editor's inside view mirrors it wrongly.
    const orient = (polygon: Pt[]): Pt[] =>
        polygon.reduce((s, q, i) => {
            const n = polygon[(i + 1) % polygon.length];
            return s + q.x * n.y - n.x * q.y;
        }, 0) < 0 ? [...polygon].reverse() : polygon;
    for (const p of panels) {
        p.polygon = orient(p.polygon);
        if (p.holes) p.holes = p.holes.map(orient);
    }
    // Pacdora 3D motion: tube/glue fixed folded, flaps unfold together
    // with slight sequencing (auto-lock, dust, holder, tuck last).
    const STAGES: Record<string, [number, number]> = {
        'wall-1': [0, 0], glue: [0, 0], 'wall-2': [0, 0],
        'wall-3': [0, 0], 'wall-4': [0, 0],
        'bottom-minor-1': [0, 0.7], 'bottom-minor-2': [0, 0.7], 'bottom-minor-3': [0, 0.7], 'bottom-minor-4': [0, 0.7],
        'bottom-major-1': [0, 0.75], 'bottom-major-2': [0, 0.75], 'bottom-major-3': [0, 0.75], 'bottom-major-4': [0, 0.75],
        'dust-1': [0.1, 0.85], 'dust-2': [0.1, 0.85], 'dust-3': [0.1, 0.85], 'dust-4': [0.1, 0.85],
        holder: [0.2, 0.95], tuck: [0.3, 1],
    };
    for (const p of panels) {
        p.foldStage = STAGES[p.id];
        // Layering, no z-fight: dust/minor under, holder below tuck top.
        if (p.id.startsWith('dust-') || p.id.startsWith('bottom-minor')) p.foldAngle = 89;
        if (p.id === 'holder') p.foldAngle = 88;
    }

    return {
        panels,
        cutPath, creasePaths: creases, bleedPath, safePath: safePathFor(panels), bleed,
        overallSize: { minX: 0, minY: 0, maxX: width, maxY: height, width, height },
        sizes: (() => {
            // Offsets from manufacture, piecewise through Pacdora Info points.
            const pw = (pts: [number, number][]) => {
                if (t <= pts[0][0]) return pts[0][1] * (t / pts[0][0]);
                for (let i = 1; i < pts.length; i++)
                    if (t <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
                return pts[pts.length - 1][1];
            };
            let iL: number, oL: number, iH: number, oH: number;
            if (stock === 'corrugated-e') { iL = 2; oL = 1; iH = 3.2; oH = 2.2; }
            else if (stock === 'corrugated-f') { iL = 1; oL = 1.4; iH = 2.2; oH = 2.6; }
            else if (corrugated) { iL = 1; oL = t; iH = 1 + t; oH = 1 + t; } // N t1 exact
            else {
                iL = pw([[0.27, 0.26], [0.5, 0.6]]); oL = pw([[0.27, 0.14], [0.5, 0.4]]);
                iH = pw([[0.27, 0.54], [0.5, 1.1]]); oH = pw([[0.27, 0.46], [0.5, 0.9]]);
            }
            return {
                inner: { length: L - iL, width: W - iL, depth: H - iH },
                knife: { length: L, width: W, depth: H },
                outer: { length: L + oL, width: W + oL, depth: H + oH },
                foldOffset: 0,
            };
        })(),
    } as DielineResult;
}
