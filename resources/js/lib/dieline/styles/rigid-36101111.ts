import type { BoxParams, DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';
import { bounds, offset, polygonsToPath, polygonToPath, pt, rect, toMm } from '../geometry';
import { sheetGrid } from './sheetGrid';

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
 * Pacdora 36101111 "Cosmetics box with lid" (rigid, greyboard + wrap).
 *
 * Measured from Sarim's Pacdora .ai export at L180 x W150 x H40 mm,
 * Manufacture dimensions, custom thickness t = 2 mm (range 0.5-3 mm).
 * Six sheets, in Pacdora order: interior hard board, interior outside wrap,
 * interior inside wrap, cover hard board, cover outside wrap, cover inside wrap.
 * Pacdora has no Details tab for this model, so there are no Flap Details,
 * and no overall dimension arrows on its canvas.
 *
 * Thickness warning: only the t = 2 mm export has been measured so far.
 * Every constant below that is expressed in terms of t (rim = t + 0.4,
 * cover board width = L + 3t, panel allowances 2t + 1.5, liner inset
 * 2t + 1, ...) is the most defensible reading of the t = 2 geometry, NOT
 * yet verified against Pacdora at t = 0.5 / 1 / 3 mm. They are collected
 * in ALLOWANCES so they can be corrected in one place when those exports
 * arrive. Do not claim other thicknesses match Pacdora until then.
 */
const ALLOWANCES = {
    /** Rim strip over a board edge: 2.4 mm at t = 2. Unverified vs t. */
    rim: (t: number) => t + 0.4,
    /** Interior wrap centre face is this much larger than L x W (0.7 at t = 2). */
    wrapFaceExtra: 0.7,
    /** Interior wrap wall is H + this (0.3 at t = 2). */
    wrapWallExtra: 0.3,
    /** Interior wrap turn-in is H - this (37.85 at H = 40; also Pacdora inner depth). */
    turnInShort: 2.15,
    /** Interior wrap corner ear tip beyond the turn-in. */
    ear: 5,
    /** Inside liner inset from L / W in total: 5 at t = 2. Unverified vs t. */
    linerInset: (t: number) => 2 * t + 1,
    /** Cover board width is L + this: 6 at t = 2. Unverified vs t. */
    coverWidthExtra: (t: number) => 3 * t,
    /** Cover board first panel is H + this: 2.5 at t = 2. Unverified vs t. */
    coverFirstExtra: (t: number) => t + 0.5,
    /** Cover board large panels are W + this, third panel H + this: 5.5 at t = 2. */
    coverPanelExtra: (t: number) => 2 * t + 1.5,
    /** Cover outside wrap centre is cover board width + this (0.6), panels +0.3 each end. */
    coverWrapExtra: 0.6,
    /** Cover outside wrap turn-in on every side (29.6 at t = 2). Unverified vs t/H. */
    coverTurnIn: 29.6,
    /** Cover inside wrap width is cover board width - this (15.4 at t = 2). */
    coverLinerInset: 15.4,
    /** Cover inside wrap end panels: H - 5.2 and a fixed 30 at H = 40. */
    coverLinerFirstShort: 5.2,
    coverLinerLast: 30,
    /** Interior board corner chamfer leg: 20 at H = 40, read as H / 2. */
    chamfer: (h: number) => h / 2,
    /** Three circles on the interior board front wall. Count/spacing vs L unverified. */
    holeDiameter: 15,
    holeInset: 27.5,
    /** Cover board tick marks near one end. Count/spacing vs L unverified. */
    tickInset: 27.5,
    tickY: [11.5, 15.5] as const,
    /** Quarter-circle fillets on the interior wrap cut (8 in the .ai, r = 1.5). */
    fillet: 1.5,
    bleed: 3,
};

type Sheet = {
    part: DesignPartKey;
    name: string;
    /** Which face of the finished box the drawn sheet face becomes:
     *  the two inside wrapping papers are 'inside', the rest 'outside'.
     *  Marking a liner 'outside' puts the outside artwork/colour on it
     *  and leaves the inside view with nothing to show on that sheet. */
    side: 'outside' | 'inside';
    /** Outer cut contour, local origin at the cut bounds' top-left. */
    contour: Pt[];
    /** Full cut path (contour plus ticks / holes), local origin. */
    cut: string;
    creases: string[];
    bleed: string;
    width: number;
    height: number;
};

const f = (v: number) => Math.round(v * 1000) / 1000;
const line = (a: Pt, b: Pt) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`;
const pathOf = (points: Pt[]) => polygonToPath(points.map((p) => pt(f(p.x), f(p.y))));
const circle = (cx: number, cy: number, r: number) =>
    `M${f(cx - r)} ${f(cy)}C${f(cx - r)} ${f(cy - r * 0.5523)} ${f(cx - r * 0.5523)} ${f(cy - r)} ${f(cx)} ${f(cy - r)}` +
    `C${f(cx + r * 0.5523)} ${f(cy - r)} ${f(cx + r)} ${f(cy - r * 0.5523)} ${f(cx + r)} ${f(cy)}` +
    `C${f(cx + r)} ${f(cy + r * 0.5523)} ${f(cx + r * 0.5523)} ${f(cy + r)} ${f(cx)} ${f(cy + r)}` +
    `C${f(cx - r * 0.5523)} ${f(cy + r)} ${f(cx - r)} ${f(cy + r * 0.5523)} ${f(cx - r)} ${f(cy)}Z`;
/**
 * Closed contour path where the listed tangent-point segments are true
 * quarter-circle fillets (cubic C, kappa as in `circle`), not straight
 * chords. The contour points themselves stay the tangent points, so panel
 * polygon / bounds / extents are unchanged; only the cut line curves.
 * The arc centre is the rectangle corner on the material side of the
 * chord (the tangent at one end is a kink against the next straight edge
 * in the .ai, so tangents come from the centre, not the neighbouring
 * segments). At the measured t = 2 every chord is 1.5 x 1.5, a true
 * r = 1.5 quarter circle matching the .ai control points exactly; at
 * other thicknesses the rim-derived tangent points move (unverified, see
 * header) and the cubic follows them instead of looping. Every other
 * segment is a plain L, as in the .ai.
 */
const filletKey = (a: Pt, b: Pt) => `${f(a.x)},${f(a.y)}>${f(b.x)},${f(b.y)}`;
/** Cubic control points for each fillet segment, keyed by its tangent points. */
const filletCubics = (points: Pt[], fillets: [Pt, Pt][]) => {
    const area = points.reduce((sum, q, j) => {
        const n = points[(j + 1) % points.length];
        return sum + q.x * n.y - n.x * q.y;
    }, 0);
    const side = Math.sign(area) || 1;
    // Control-point offset from a tangent point: kappa along its tangent
    // axis, scaled by the chord's extent on that axis.
    const control = (p: Pt, centre: Pt, chord: Pt, sign: 1 | -1) => {
        const r = pt(Math.sign(p.x - centre.x), Math.sign(p.y - centre.y));
        let t = pt(-r.y, r.x);
        if (t.x * chord.x + t.y * chord.y < 0) t = pt(-t.x, -t.y);
        const k = 0.5523 * (t.x !== 0 ? Math.abs(chord.x) : Math.abs(chord.y));
        return pt(p.x + sign * t.x * k, p.y + sign * t.y * k);
    };
    const cubics = new Map<string, { id: number; c1: Pt; c2: Pt }>();
    fillets.forEach(([a, b], id) => {
        const chord = pt(b.x - a.x, b.y - a.y);
        const candidates = [pt(b.x, a.y), pt(a.x, b.y)];
        const centre = candidates.find((c) => side * (chord.x * (c.y - a.y) - chord.y * (c.x - a.x)) > 0) ?? candidates[0];
        cubics.set(filletKey(a, b), { id, c1: control(a, centre, chord, 1), c2: control(b, centre, chord, -1) });
    });
    return cubics;
};
const filletedPath = (points: Pt[], fillets: [Pt, Pt][]) => {
    const cubics = filletCubics(points, fillets);
    let d = `M${f(points[0].x)} ${f(points[0].y)}`;
    for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const cubic = cubics.get(filletKey(a, b));
        d += cubic
            ? ` C${f(cubic.c1.x)} ${f(cubic.c1.y)} ${f(cubic.c2.x)} ${f(cubic.c2.y)} ${f(b.x)} ${f(b.y)}`
            : ` L${f(b.x)} ${f(b.y)}`;
    }
    return `${d} Z`;
};

type BleedSeg = { a: Pt; b: Pt; arc?: number; join?: boolean; cubic?: [Pt, Pt] };
/**
 * True 3 mm bleed offset of a cut contour, as in the Pacdora .ai: straight
 * runs parallel to the cut at exactly 3 mm, sharp miter corners where the
 * cut corner is sharp (rectangular liners, cover-wrap chamfers), a smooth
 * cubic where the cut itself is filleted, and the small stepped notches of
 * the interior wrap trimmed where neighbouring offset runs cross, instead
 * of the bleed diving in after every tick. At the measured size this
 * reproduces the .ai bleed lengths (interior wrap 1326.2 vs 1326.5 mm,
 * cover wrap and both liners exact) and its bounding box on every sheet.
 *
 * Method: shift every contour edge out by the bleed, join neighbouring
 * shifted edges through their offset-line intersection (miter at convex
 * corners, trim point at concave ones), split the resulting segment soup
 * at every crossing, keep only the pieces whose midpoint is still a full
 * bleed away from the cut, prune dead-end spurs, then trace the outer
 * loop. Fillet arcs are sampled before offsetting and the surviving arc
 * run is refitted as one cubic, so the bleed follows the fillet instead
 * of shortcutting across its chord.
 */
const bleedOffset = (contour: Pt[], fillets: [Pt, Pt][] = []): string => {
    const d = ALLOWANCES.bleed;
    const cubics = filletCubics(contour, fillets);
    const expanded: { p: Pt; arc?: number }[] = [];
    contour.forEach((p, i) => {
        const q = contour[(i + 1) % contour.length];
        const cubic = cubics.get(filletKey(p, q));
        if (!cubic) {
            expanded.push({ p });
            return;
        }
        expanded.push({ p, arc: cubic.id });
        for (let k = 1; k < 12; k++) {
            const u = k / 12;
            const v = 1 - u;
            expanded.push({
                arc: cubic.id,
                p: pt(
                    v ** 3 * p.x + 3 * v * v * u * cubic.c1.x + 3 * v * u * u * cubic.c2.x + u ** 3 * q.x,
                    v ** 3 * p.y + 3 * v * v * u * cubic.c1.y + 3 * v * u * u * cubic.c2.y + u ** 3 * q.y,
                ),
            });
        }
        expanded.push({ p: q, arc: cubic.id });
    });
    const ring: { p: Pt; arc?: number }[] = [];
    for (const item of expanded) {
        const last = ring[ring.length - 1];
        if (last && Math.hypot(item.p.x - last.p.x, item.p.y - last.p.y) < 1e-9) {
            if (last.arc === undefined) last.arc = item.arc;
        } else {
            ring.push({ ...item });
        }
    }
    if (ring.length > 1
        && Math.hypot(ring[0].p.x - ring[ring.length - 1].p.x, ring[0].p.y - ring[ring.length - 1].p.y) < 1e-9) {
        ring.pop();
    }
    const area = ring.reduce((sum, q, j) => {
        const n = ring[(j + 1) % ring.length].p;
        return sum + q.p.x * n.y - n.x * q.p.y;
    }, 0);
    const side = Math.sign(area) || 1;
    const edges = ring.map((item, i) => {
        const a = item.p;
        const b = ring[(i + 1) % ring.length].p;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const dir = pt((b.x - a.x) / len, (b.y - a.y) / len);
        return {
            a, b, dir,
            normal: pt(side * dir.y, -side * dir.x),
            arc: item.arc !== undefined && item.arc === ring[(i + 1) % ring.length].arc ? item.arc : undefined,
        };
    }).filter((e) => Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) > 1e-12);
    const raw: BleedSeg[] = edges.map((e) => ({
        a: pt(e.a.x + e.normal.x * d, e.a.y + e.normal.y * d),
        b: pt(e.b.x + e.normal.x * d, e.b.y + e.normal.y * d),
        arc: e.arc,
    }));
    edges.forEach((next, i) => {
        const prev = edges[(i + edges.length - 1) % edges.length];
        const v = next.a;
        const pPrev = pt(v.x + prev.normal.x * d, v.y + prev.normal.y * d);
        const pNext = pt(v.x + next.normal.x * d, v.y + next.normal.y * d);
        if (Math.hypot(pNext.x - pPrev.x, pNext.y - pPrev.y) < 1e-9) return;
        const den = prev.dir.x * next.dir.y - prev.dir.y * next.dir.x;
        if (Math.abs(den) < 1e-12) {
            raw.push({ a: pPrev, b: pNext, join: true });
            return;
        }
        const t = ((pNext.x - pPrev.x) * next.dir.y - (pNext.y - pPrev.y) * next.dir.x) / den;
        const miter = pt(pPrev.x + t * prev.dir.x, pPrev.y + t * prev.dir.y);
        // Bevel instead of an over-long spike at a very acute convex corner.
        if (side * den > 0 && Math.hypot(miter.x - v.x, miter.y - v.y) > 4 * d) {
            raw.push({ a: pPrev, b: pNext, join: true });
        } else {
            raw.push({ a: pPrev, b: miter, join: true }, { a: miter, b: pNext, join: true });
        }
    });
    // Split every segment at its crossings (and at collinear overlaps).
    const splits = raw.map(() => new Set([0, 1]));
    const rawBounds = raw.map((s) => ({
        minX: Math.min(s.a.x, s.b.x), maxX: Math.max(s.a.x, s.b.x),
        minY: Math.min(s.a.y, s.b.y), maxY: Math.max(s.a.y, s.b.y),
    }));
    for (let i = 0; i < raw.length; i++) {
        const a = raw[i].a;
        const r = pt(raw[i].b.x - a.x, raw[i].b.y - a.y);
        for (let j = i + 1; j < raw.length; j++) {
            if (rawBounds[i].maxX < rawBounds[j].minX || rawBounds[j].maxX < rawBounds[i].minX
                || rawBounds[i].maxY < rawBounds[j].minY || rawBounds[j].maxY < rawBounds[i].minY) continue;
            const c = raw[j].a;
            const s = pt(raw[j].b.x - c.x, raw[j].b.y - c.y);
            const den = r.x * s.y - r.y * s.x;
            if (Math.abs(den) < 1e-12) {
                if (Math.abs((c.x - a.x) * r.y - (c.y - a.y) * r.x) < 1e-9) {
                    const project = (p: Pt, origin: Pt, vec: Pt) => {
                        const len2 = vec.x * vec.x + vec.y * vec.y;
                        return len2 ? ((p.x - origin.x) * vec.x + (p.y - origin.y) * vec.y) / len2 : -1;
                    };
                    for (const p of [c, raw[j].b]) {
                        const t = project(p, a, r);
                        if (t > 0 && t < 1) splits[i].add(t);
                    }
                    for (const p of [a, raw[i].b]) {
                        const u = project(p, c, s);
                        if (u > 0 && u < 1) splits[j].add(u);
                    }
                }
                continue;
            }
            const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
            const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
            if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) {
                splits[i].add(Math.max(0, Math.min(1, t)));
                splits[j].add(Math.max(0, Math.min(1, u)));
            }
        }
    }
    const snap = (p: Pt) => pt(Math.round(p.x * 1e6) / 1e6, Math.round(p.y * 1e6) / 1e6);
    const distToCut = (p: Pt) => {
        let inside = false;
        let best = Infinity;
        for (let i = 0; i < ring.length; i++) {
            const a = ring[i].p;
            const b = ring[(i + 1) % ring.length].p;
            if ((a.y > p.y) !== (b.y > p.y) && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)) {
                inside = !inside;
            }
            if (Math.max(a.x, b.x) < p.x - best || Math.min(a.x, b.x) > p.x + best
                || Math.max(a.y, b.y) < p.y - best || Math.min(a.y, b.y) > p.y + best) continue;
            const vx = b.x - a.x;
            const vy = b.y - a.y;
            const len2 = vx * vx + vy * vy;
            const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2)) : 0;
            best = Math.min(best, Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy)));
        }
        return inside ? 0 : best;
    };
    const keptByKey = new Map<string, BleedSeg>();
    raw.forEach((seg, i) => {
        const ts = [...splits[i]].sort((x, y) => x - y);
        for (let k = 0; k + 1 < ts.length; k++) {
            if (ts[k + 1] - ts[k] < 1e-12) continue;
            const a = snap(pt(seg.a.x + (seg.b.x - seg.a.x) * ts[k], seg.a.y + (seg.b.y - seg.a.y) * ts[k]));
            const b = snap(pt(seg.a.x + (seg.b.x - seg.a.x) * ts[k + 1], seg.a.y + (seg.b.y - seg.a.y) * ts[k + 1]));
            if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-9) continue;
            if (distToCut(pt((a.x + b.x) / 2, (a.y + b.y) / 2)) < d - 0.01) continue;
            const key = `${a.x},${a.y}>${b.x},${b.y}`;
            const existing = keptByKey.get(key);
            if (!existing || (existing.arc !== undefined && seg.arc === undefined)) {
                keptByKey.set(key, { a, b, arc: seg.arc, join: seg.join });
            }
        }
    });
    let kept = [...keptByKey.values()];
    // Prune dead-end spurs left where a shifted run dives inside the offset.
    for (;;) {
        const outs = new Set(kept.map((s) => `${s.a.x},${s.a.y}`));
        const ins = new Set(kept.map((s) => `${s.b.x},${s.b.y}`));
        const pruned = kept.filter((s) => outs.has(`${s.b.x},${s.b.y}`) && ins.has(`${s.a.x},${s.a.y}`));
        if (pruned.length === kept.length || pruned.length === 0) break;
        kept = pruned;
    }
    // Trace the outer loop; small trimmed loops share nodes with it, so try
    // both branch rules from each extreme side and keep the largest loop.
    if (kept.length === 0) {
        const xs = contour.map((p) => p.x);
        const ys = contour.map((p) => p.y);
        return pathOf([
            pt(Math.min(...xs) - d, Math.min(...ys) - d), pt(Math.max(...xs) + d, Math.min(...ys) - d),
            pt(Math.max(...xs) + d, Math.max(...ys) + d), pt(Math.min(...xs) - d, Math.max(...ys) + d),
        ]);
    }
    const outgoing = new Map<string, number[]>();
    kept.forEach((s, i) => {
        const key = `${s.a.x},${s.a.y}`;
        outgoing.set(key, [...(outgoing.get(key) ?? []), i]);
    });
    const extreme = (score: (s: BleedSeg) => number) => kept.reduce(
        (best, s, i) => (score(s) < score(kept[best]) ? i : best), 0);
    const starts = [...new Set([
        extreme((s) => (s.a.y + s.b.y) / 2),
        extreme((s) => -(s.a.y + s.b.y) / 2),
        extreme((s) => (s.a.x + s.b.x) / 2),
        extreme((s) => -(s.a.x + s.b.x) / 2),
    ])];
    let loop: BleedSeg[] = [];
    let loopArea = 0;
    for (const rule of ['face', 'straight'] as const) {
        for (const start of starts) {
            const candidate: BleedSeg[] = [];
            const seen = new Set<number>();
            let idx = start;
            while (!seen.has(idx)) {
                seen.add(idx);
                candidate.push(kept[idx]);
                const seg = kept[idx];
                const cands = outgoing.get(`${seg.b.x},${seg.b.y}`) ?? [];
                if (cands.length === 0) break;
                if (cands.length === 1) {
                    idx = cands[0];
                } else if (rule === 'straight') {
                    const dir = pt(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
                    const len = Math.hypot(dir.x, dir.y) || 1;
                    idx = cands.reduce((best, c) => {
                        const dot = (s: BleedSeg) => ((s.b.x - s.a.x) * dir.x + (s.b.y - s.a.y) * dir.y)
                            / (len * (Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1));
                        return dot(kept[c]) > dot(kept[best]) ? c : best;
                    }, cands[0]);
                } else {
                    const rev = Math.atan2(seg.a.y - seg.b.y, seg.a.x - seg.b.x);
                    idx = cands.reduce((best, c) => {
                        const diff = (s: BleedSeg) => (Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) - rev
                            + 2 * Math.PI) % (2 * Math.PI);
                        return diff(kept[c]) > diff(kept[best]) ? c : best;
                    }, cands[0]);
                }
            }
            if (candidate.length < 3
                || Math.abs(candidate[candidate.length - 1].b.x - candidate[0].a.x) > 1e-6
                || Math.abs(candidate[candidate.length - 1].b.y - candidate[0].a.y) > 1e-6) continue;
            const candArea = candidate.reduce((sum, s) => sum + s.a.x * s.b.y - s.b.x * s.a.y, 0) / 2;
            if (Math.sign(candArea) === side && Math.abs(candArea) > Math.abs(loopArea)) {
                loop = candidate;
                loopArea = candArea;
            }
        }
    }
    if (loop.length === 0) {
        // Never expected for these sheets; a plain expanded box beats no bleed.
        const xs = contour.map((p) => p.x);
        const ys = contour.map((p) => p.y);
        return pathOf([
            pt(Math.min(...xs) - d, Math.min(...ys) - d), pt(Math.max(...xs) + d, Math.min(...ys) - d),
            pt(Math.max(...xs) + d, Math.max(...ys) + d), pt(Math.min(...xs) - d, Math.max(...ys) + d),
        ]);
    }
    // Refit each surviving fillet-arc run as a single cubic.
    const segs: BleedSeg[] = [];
    for (let i = 0; i < loop.length;) {
        const seg = loop[i];
        if (seg.arc === undefined) {
            segs.push(seg);
            i++;
            continue;
        }
        let lastArc = i;
        let arcSegs = 0;
        for (let j = i; j < loop.length; j++) {
            if (loop[j].arc === seg.arc) {
                lastArc = j;
                arcSegs++;
            } else if (!(loop[j].join && (loop[j + 1]?.arc === seg.arc
                || (loop[j + 1]?.join && loop[j + 2]?.arc === seg.arc)))) {
                break;
            }
        }
        let start = seg.a;
        let end = loop[lastArc].b;
        let next = lastArc + 1;
        // Absorb the short join pieces at either end of the arc run.
        let absorbed = 0;
        while (segs.length && segs[segs.length - 1].join && absorbed < 0.35) {
            const joinSeg = segs[segs.length - 1];
            absorbed += Math.hypot(joinSeg.b.x - joinSeg.a.x, joinSeg.b.y - joinSeg.a.y);
            start = joinSeg.a;
            segs.pop();
        }
        absorbed = 0;
        while (next < loop.length && loop[next].join && absorbed < 0.35) {
            absorbed += Math.hypot(loop[next].b.x - loop[next].a.x, loop[next].b.y - loop[next].a.y);
            end = loop[next].b;
            next++;
        }
        const chord = Math.hypot(end.x - start.x, end.y - start.y);
        if (arcSegs < 3 || chord < 0.5) {
            for (let j = i; j < next; j++) segs.push(loop[j]);
            i = next;
            continue;
        }
        // Tangents from the circle through the run's start, middle and end.
        const runPts = [start, ...loop.slice(i, lastArc + 1).map((s) => s.b), end];
        const mid = runPts[Math.floor(runPts.length / 2)];
        const det = 2 * (start.x * (mid.y - end.y) + mid.x * (end.y - start.y) + end.x * (start.y - mid.y));
        let tanStart: Pt;
        let tanEnd: Pt;
        if (Math.abs(det) < 1e-9) {
            const unit = (s: BleedSeg) => {
                const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1;
                return pt((s.b.x - s.a.x) / len, (s.b.y - s.a.y) / len);
            };
            tanStart = unit(seg);
            tanEnd = unit(loop[lastArc]);
        } else {
            const sq = (p: Pt) => p.x * p.x + p.y * p.y;
            const centre = pt(
                (sq(start) * (mid.y - end.y) + sq(mid) * (end.y - start.y) + sq(end) * (start.y - mid.y)) / det,
                (sq(start) * (end.x - mid.x) + sq(mid) * (start.x - end.x) + sq(end) * (mid.x - start.x)) / det,
            );
            const tangent = (p: Pt, towards: Pt) => {
                const r = pt(p.x - centre.x, p.y - centre.y);
                const len = Math.hypot(r.x, r.y) || 1;
                let t = pt(-r.y / len, r.x / len);
                if (t.x * towards.x + t.y * towards.y < 0) t = pt(-t.x, -t.y);
                return t;
            };
            tanStart = tangent(start, pt(mid.x - start.x, mid.y - start.y));
            tanEnd = tangent(end, pt(end.x - mid.x, end.y - mid.y));
        }
        const angle = Math.acos(Math.max(-1, Math.min(1, tanStart.x * tanEnd.x + tanStart.y * tanEnd.y)));
        if (angle < 0.05) {
            for (let j = i; j < next; j++) segs.push(loop[j]);
            i = next;
            continue;
        }
        const k = chord / 3 / Math.cos(angle / 4) ** 2;
        segs.push({
            a: start, b: end,
            cubic: [pt(start.x + k * tanStart.x, start.y + k * tanStart.y),
                pt(end.x - k * tanEnd.x, end.y - k * tanEnd.y)],
        });
        i = next;
    }
    // Drop split points that sit on a straight run, and the short
    // backtracking spikes left where offset runs cross near a step.
    for (let i = 0; i < segs.length && segs.length > 3;) {
        const prev = segs[(i + segs.length - 1) % segs.length];
        const next = segs[i];
        if (prev.cubic || next.cubic) {
            i++;
            continue;
        }
        const v1 = pt(prev.b.x - prev.a.x, prev.b.y - prev.a.y);
        const v2 = pt(next.b.x - next.a.x, next.b.y - next.a.y);
        const len1 = Math.hypot(v1.x, v1.y);
        const len2 = Math.hypot(v2.x, v2.y);
        const cross = Math.abs(v1.x * v2.y - v1.y * v2.x);
        const dot = v1.x * v2.x + v1.y * v2.y;
        const straight = len1 * len2 > 0 && cross <= 1e-6 * len1 * len2 && dot > 0;
        const spike = len1 * len2 > 0 && dot < -0.9 * len1 * len2 && Math.min(len1, len2) < 1.5;
        if (straight || spike) {
            prev.b = next.b;
            segs.splice(i, 1);
            if (Math.hypot(prev.b.x - prev.a.x, prev.b.y - prev.a.y) < 1e-9) {
                segs.splice(segs.indexOf(prev), 1);
            }
        } else {
            i++;
        }
    }
    let path = `M${f(segs[0].a.x)} ${f(segs[0].a.y)}`;
    for (const seg of segs) {
        path += seg.cubic
            ? ` C${f(seg.cubic[0].x)} ${f(seg.cubic[0].y)} ${f(seg.cubic[1].x)} ${f(seg.cubic[1].y)} ${f(seg.b.x)} ${f(seg.b.y)}`
            : ` L${f(seg.b.x)} ${f(seg.b.y)}`;
    }
    return `${path} Z`;
};

/** 1. Hard board paper of interior box: floor L x W, walls H, chamfered corners. */
function interiorBoard(L: number, W: number, H: number): Sheet {
    const w = L + 2 * H;
    const h = W + 2 * H;
    const c = ALLOWANCES.chamfer(H);
    const contour = [
        pt(c, 0), pt(w - c, 0), pt(w, c), pt(w, h - c),
        pt(w - c, h), pt(c, h), pt(0, h - c), pt(0, c),
    ];
    const ticks: string[] = [];
    for (const y of [H, H + W]) {
        ticks.push(line(pt(0, y), pt(4, y)), line(pt(8, y), pt(H, y)),
            line(pt(H + L, y), pt(w - 8, y)), line(pt(w - 4, y), pt(w, y)));
    }
    for (const x of [H, H + L]) {
        ticks.push(line(pt(x, 0), pt(x, 4)), line(pt(x, 8), pt(x, H)),
            line(pt(x, H + W), pt(x, h - 8)), line(pt(x, h - 4), pt(x, h)));
    }
    const r = ALLOWANCES.holeDiameter / 2;
    const cy = H + W + H / 2;
    const holes = [H + ALLOWANCES.holeInset, H + L / 2, H + L - ALLOWANCES.holeInset]
        .map((cx) => circle(cx, cy, r));
    return {
        part: 'base-board', name: 'Hard board paper of interior box',
        side: 'outside',
        contour, width: w, height: h, bleed: '',
        cut: [pathOf(contour), ...ticks, ...holes].join(''),
        creases: [
            line(pt(H, H), pt(H, H + W)), line(pt(H, H), pt(H + L, H)),
            line(pt(H + L, H), pt(H + L, H + W)), line(pt(H, H + W), pt(H + L, H + W)),
        ],
    };
}

/** 2. Outside wrapping paper of interior box: centre, walls, rims, turn-ins, ears. */
function interiorWrap(L: number, W: number, H: number, t: number): Sheet {
    const rim = ALLOWANCES.rim(t);
    const wall = H + ALLOWANCES.wrapWallExtra;
    const turn = H - ALLOWANCES.turnInShort;
    const ear = ALLOWANCES.ear;
    // Landmarks from one edge: ear tip, turn-in, rim, wall, centre, mirrored.
    const axis = (centre: number) => {
        const a = ear + turn;          // 42.85
        const b = a + rim;             // 45.25
        const c = b + wall;            // 85.55, centre starts
        const d = c + centre;          // centre ends
        const e = d + wall;
        const g = e + rim;
        const total = g + turn + ear;
        return { a, b, c, d, e, g, total };
    };
    const X = axis(L + ALLOWANCES.wrapFaceExtra);
    const Y = axis(W + ALLOWANCES.wrapFaceExtra);
    // Stepped corner contour, following the .ai cut path point for point.
    const corner = (x: typeof X, y: typeof Y): Pt[] => [
        pt(x.c - 20, y.b), pt(x.c - 2, y.b - 2), pt(x.c, y.b - 0.5), pt(x.c, y.b - 0.9),
        pt(x.c + ALLOWANCES.fillet, y.a), pt(x.c + 1.5, ear), pt(x.c + 6.5, 0),
    ];
    const contour: Pt[] = [
        ...corner(X, Y),
        pt(X.d - 6.5, 0), pt(X.d - 1.5, ear), pt(X.d - 1.5, Y.a),
        pt(X.d, Y.b - 0.9), pt(X.d, Y.b - 0.5), pt(X.d + 2, Y.b - 2), pt(X.d + 20, Y.b),
        pt(X.d + 20, Y.c - 2.5), pt(X.d + 2.65, Y.c - 2.5), pt(X.d + 0.15, Y.c),
        pt(X.d + 0.65, Y.c + 0.5), pt(X.e + 0.9, Y.c + 0.5), pt(X.g, Y.c + 2),
        pt(X.total - ear, Y.c + 2), pt(X.total, Y.c + 7),
        pt(X.total, Y.d - 7), pt(X.total - ear, Y.d - 2), pt(X.g, Y.d - 2),
        pt(X.e + 0.9, Y.d - 0.5), pt(X.d + 0.65, Y.d - 0.5), pt(X.d + 0.15, Y.d),
        pt(X.d + 2.65, Y.d + 2.5), pt(X.d + 20, Y.d + 2.5), pt(X.d + 20, Y.e),
        pt(X.d + 2, Y.e + 2), pt(X.d, Y.e + 0.5), pt(X.d, Y.e + 0.9),
        pt(X.d - ALLOWANCES.fillet, Y.g), pt(X.d - 1.5, Y.total - ear), pt(X.d - 6.5, Y.total),
        pt(X.c + 6.5, Y.total), pt(X.c + 1.5, Y.total - ear), pt(X.c + ALLOWANCES.fillet, Y.g),
        pt(X.c, Y.e + 0.9), pt(X.c, Y.e + 0.5), pt(X.c - 2, Y.e + 2), pt(X.c - 20, Y.e),
        pt(X.c - 20, Y.d + 2.5), pt(X.c - 2.65, Y.d + 2.5), pt(X.c - 0.15, Y.d),
        pt(X.c - 0.65, Y.d - 0.5), pt(X.b - 0.9, Y.d - 0.5), pt(X.a, Y.d - 2),
        pt(ear, Y.d - 2), pt(0, Y.d - 7),
        pt(0, Y.c + 7), pt(ear, Y.c + 2), pt(X.a, Y.c + 2),
        pt(X.b - 0.9, Y.c + 0.5), pt(X.c - 0.65, Y.c + 0.5), pt(X.c - 0.15, Y.c),
        pt(X.c - 2.65, Y.c - 2.5), pt(X.c - 20, Y.c - 2.5),
    ];
    const creases = [
        line(pt(X.c + 1.5, ear), pt(X.d - 1.5, ear)),
        line(pt(X.c, Y.b + 0.5), pt(X.c, Y.b)),
        line(pt(X.c + 1.5, Y.a), pt(X.d - 1.5, Y.a)),
        line(pt(X.d, Y.b + 0.5), pt(X.d, Y.b)),
        line(pt(X.c - 20, Y.b), pt(X.c, Y.b)),
        line(pt(X.c, Y.b), pt(X.c, Y.c)),
        line(pt(X.c, Y.b), pt(X.d, Y.b)),
        line(pt(X.d, Y.b), pt(X.d, Y.c)),
        line(pt(X.d, Y.b), pt(X.d + 20, Y.b)),
        line(pt(X.a, Y.c + 2), pt(X.a, Y.d - 2)),
        line(pt(ear, Y.c + 2), pt(ear, Y.d - 2)),
        line(pt(X.b, Y.c + 0.5), pt(X.b, Y.d - 0.5)),
        line(pt(X.c, Y.c), pt(X.c, Y.d + 0.5)),
        line(pt(X.c, Y.c), pt(X.d, Y.c)),
        line(pt(X.d, Y.c), pt(X.d, Y.d + 0.5)),
        line(pt(X.e, Y.c + 0.5), pt(X.e, Y.d - 0.5)),
        line(pt(X.g, Y.c + 2), pt(X.g, Y.d - 2)),
        line(pt(X.total - ear, Y.c + 2), pt(X.total - ear, Y.d - 2)),
        line(pt(X.c, Y.d), pt(X.c - 0.15, Y.d)),
        line(pt(X.c, Y.d), pt(X.d, Y.d)),
        line(pt(X.c - 20, Y.e), pt(X.c, Y.e)),
        line(pt(X.c, Y.e), pt(X.c, Y.e + 0.5)),
        line(pt(X.c, Y.e), pt(X.d, Y.e)),
        line(pt(X.d, Y.e), pt(X.d, Y.e + 0.5)),
        line(pt(X.d, Y.e), pt(X.d + 20, Y.e)),
        line(pt(X.c + 1.5, Y.g), pt(X.d - 1.5, Y.g)),
        line(pt(X.c + 1.5, Y.total - ear), pt(X.d - 1.5, Y.total - ear)),
    ];
    // The .ai cut has eight r = 1.5 quarter-circle fillets where the
    // turn-in steps meet the rim / ear lines; every other cut segment,
    // and all crease lines on every sheet, are straight.
    const fillets: [Pt, Pt][] = [
        [pt(X.c, Y.b - 0.9), pt(X.c + ALLOWANCES.fillet, Y.a)],
        [pt(X.d - ALLOWANCES.fillet, Y.a), pt(X.d, Y.b - 0.9)],
        [pt(X.e + 0.9, Y.c + 0.5), pt(X.g, Y.c + 2)],
        [pt(X.g, Y.d - 2), pt(X.e + 0.9, Y.d - 0.5)],
        [pt(X.d, Y.e + 0.9), pt(X.d - ALLOWANCES.fillet, Y.g)],
        [pt(X.c + ALLOWANCES.fillet, Y.g), pt(X.c, Y.e + 0.9)],
        [pt(X.b - 0.9, Y.d - 0.5), pt(X.a, Y.d - 2)],
        [pt(X.a, Y.c + 2), pt(X.b - 0.9, Y.c + 0.5)],
    ];
    return {
        part: 'base', name: 'Outside - Wrapping paper of interior box',
        side: 'outside',
        contour, width: X.total, height: Y.total,
        cut: filletedPath(contour, fillets),
        creases, bleed: bleedOffset(contour, fillets),
    };
}

/** 3. Inside wrapping paper of interior box: plain liner rectangle. */
function interiorLiner(L: number, W: number, t: number): Sheet {
    const w = L - ALLOWANCES.linerInset(t);
    const h = W - ALLOWANCES.linerInset(t);
    const contour = rect(0, 0, w, h);
    return {
        part: 'liner', name: 'Inside - Wrapping paper of interior box',
        side: 'inside',
        contour, width: w, height: h, cut: pathOf(contour), creases: [], bleed: bleedOffset(contour),
    };
}

/** Cover board panel lengths along its strip. */
function coverPanels(W: number, H: number, t: number): [number, number, number, number] {
    return [
        H + ALLOWANCES.coverFirstExtra(t),
        W + ALLOWANCES.coverPanelExtra(t),
        H + ALLOWANCES.coverPanelExtra(t),
        W + ALLOWANCES.coverPanelExtra(t),
    ];
}

/** 4. Hard board paper of cover box: long strip, four panels, three ticks. */
function coverBoard(L: number, W: number, H: number, t: number): Sheet {
    const w = L + ALLOWANCES.coverWidthExtra(t);
    const panels = coverPanels(W, H, t);
    const h = panels.reduce((s, v) => s + v, 0);
    const contour = rect(0, 0, w, h);
    const creases: string[] = [];
    const ticks: string[] = [];
    let y = 0;
    for (const panel of panels.slice(0, 3)) {
        y += panel;
        creases.push(line(pt(4, y), pt(w - 4, y)));
        ticks.push(line(pt(0, y), pt(4, y)), line(pt(w - 4, y), pt(w, y)));
    }
    for (const x of [ALLOWANCES.tickInset, w / 2, w - ALLOWANCES.tickInset]) {
        ticks.push(line(pt(x, ALLOWANCES.tickY[0]), pt(x, ALLOWANCES.tickY[1])));
    }
    return {
        part: 'lid-board', name: 'Hard board paper of cover box',
        side: 'outside',
        contour, width: w, height: h, bleed: '',
        cut: [pathOf(contour), ...ticks].join(''), creases,
    };
}

/** 5. Outside wrapping paper of cover box: turn-ins, rims, chamfered ends. */
function coverWrap(L: number, W: number, H: number, t: number): Sheet {
    const rim = ALLOWANCES.rim(t);
    const turn = ALLOWANCES.coverTurnIn;
    const centreW = L + ALLOWANCES.coverWidthExtra(t) + ALLOWANCES.coverWrapExtra;
    const panels = coverPanels(W, H, t);
    // Wrap panels: first and last grow by 0.3 (half the 0.6 centre extra each end).
    const wrapPanels = [panels[0] + 0.3, panels[1], panels[2], panels[3] + 0.3];
    const x = [0, turn, turn + rim, turn + rim + centreW, turn + 2 * rim + centreW,
        2 * turn + 2 * rim + centreW];
    const ySeg = [turn, rim, ...wrapPanels, rim, turn];
    const y: number[] = [0];
    for (const seg of ySeg) y.push(y[y.length - 1] + seg);
    const w = x[5];
    const h = y[8];
    const shoulder = rim + 5.219; // side shoulder drop from the rim line, as measured
    const contour: Pt[] = [
        pt(x[2], y[1]), pt(x[2] + turn, 0), pt(x[3] - turn, 0), pt(x[3], y[1]),
        pt(x[4], y[2]), pt(w, y[2] + shoulder - rim), pt(w, y[6] - shoulder + rim),
        pt(x[4], y[6]), pt(x[3], y[7]), pt(x[3] - turn, h), pt(x[2] + turn, h),
        pt(x[2], y[7]), pt(x[1], y[6]), pt(0, y[6] - shoulder + rim),
        pt(0, y[2] + shoulder - rim), pt(x[1], y[2]),
    ];
    const ticks = [
        line(pt(x[2], y[2]), pt(x[2], y[1])), line(pt(x[3], y[2]), pt(x[3], y[1])),
        line(pt(x[2], y[6]), pt(x[2], y[7])), line(pt(x[3], y[6]), pt(x[3], y[7])),
    ];
    const creases: string[] = [];
    // Horizontal creases at every segment boundary inside the strip.
    for (const yy of [y[1], y[2], y[3], y[4], y[5], y[6], y[7]]) {
        const from = yy === y[1] || yy === y[7] ? x[2] : yy === y[2] || yy === y[6] ? x[2] : 0;
        const to = yy === y[1] || yy === y[7] ? x[3] : yy === y[2] || yy === y[6] ? x[3] : w;
        creases.push(line(pt(from, yy), pt(to, yy)));
        if (yy === y[3] || yy === y[4] || yy === y[5]) {
            // side turn-in crease segments are the full-width lines above
        }
    }
    // Vertical creases: turn-in and rim lines, in the panel rows.
    for (const xx of [x[1], x[2], x[3], x[4]]) {
        creases.push(line(pt(xx, y[2]), pt(xx, y[6])));
    }
    for (const yy of [y[2], y[3], y[4], y[5], y[6]]) {
        creases.push(line(pt(x[1], yy), pt(x[2], yy)), line(pt(x[3], yy), pt(x[4], yy)));
    }
    return {
        part: 'lid', name: 'Outside - Wrapping paper of cover box',
        side: 'outside',
        contour, width: w, height: h,
        cut: [pathOf(contour), ...ticks].join(''), creases, bleed: bleedOffset(contour),
    };
}

/** 6. Inside wrapping paper of cover box: three panels with tick creases. */
function coverLiner(L: number, W: number, H: number, t: number): Sheet {
    const rim = ALLOWANCES.rim(t);
    const w = L + ALLOWANCES.coverWidthExtra(t) - ALLOWANCES.coverLinerInset;
    const first = H - ALLOWANCES.coverLinerFirstShort;
    const middle = W + ALLOWANCES.coverPanelExtra(t);
    const h = first + middle + ALLOWANCES.coverLinerLast;
    const contour = rect(0, 0, w, h);
    const creases = [
        line(pt(0, first), pt(w, first)),
        line(pt(0, first + middle), pt(w, first + middle)),
        line(pt(0, first + rim), pt(0.01, first + rim)),
        line(pt(0, first - rim), pt(0.01, first - rim)),
        line(pt(0, first + middle + rim), pt(0.01, first + middle + rim)),
        line(pt(0, first + middle - rim), pt(0.01, first + middle - rim)),
    ];
    return {
        part: 'lid-liner', name: 'Inside - Wrapping paper of cover box',
        side: 'inside',
        contour, width: w, height: h, cut: pathOf(contour), creases, bleed: bleedOffset(contour),
    };
}

export function generateRigid36101111(params: BoxParams, preview: DielineResult): DielineResult {
    const [L, W, H] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
    const t = toMm(params.rigid?.boardThickness ?? params.thickness, params.unit);
    const sheets = [
        interiorBoard(L, W, H),
        interiorWrap(L, W, H, t),
        interiorLiner(L, W, t),
        coverBoard(L, W, H, t),
        coverWrap(L, W, H, t),
        coverLiner(L, W, H, t),
    ];
    // Pacdora canvas: two rows of three, interior row first, cover row second.
    const rows: [string, Panel[]][][] = [[], []];
    sheets.forEach((sheet, i) => {
        // Uniform positive winding (y-down), as on the reference boxes,
        // so no sheet reads as already flipped in the inside view.
        const area = sheet.contour.reduce((sum, q, j) => {
            const n = sheet.contour[(j + 1) % sheet.contour.length];
            return sum + q.x * n.y - n.x * q.y;
        }, 0);
        rows[Math.floor(i / 3)].push([sheet.name, [{
            id: sheet.part, part: sheet.part, name: sheet.name,
            polygon: area < 0 ? [...sheet.contour].reverse() : sheet.contour,
            foldAngle: 0, side: sheet.side,
        }]]);
    });
    const layout = sheetGrid(rows);
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = sheets.map((sheet, i) => {
        const { minX, minY } = bounds([layout.panels[i].polygon]);
        const shift = (path: string, dx: number, dy: number) => path.replace(
            /([MLC])(-?\d*\.?\d+) (-?\d*\.?\d+)(?: (-?\d*\.?\d+) (-?\d*\.?\d+))?(?: (-?\d*\.?\d+) (-?\d*\.?\d+))?/g,
            (_m, cmd, x1, y1, x2, y2, x3, y3) => {
                let out = `${cmd}${f(+x1 + dx)} ${f(+y1 + dy)}`;
                if (x2 !== undefined) out += ` ${f(+x2 + dx)} ${f(+y2 + dy)}`;
                if (x3 !== undefined) out += ` ${f(+x3 + dx)} ${f(+y3 + dy)}`;
                return out;
            });
        partPaths[sheet.part] = { cutPath: sheet.cut, creasePaths: sheet.creases, bleedPath: sheet.bleed };
        return {
            cutPath: shift(sheet.cut, minX, minY),
            creasePaths: sheet.creases.map((c) => shift(c, minX, minY)),
            bleedPath: sheet.bleed ? shift(sheet.bleed, minX, minY) : '',
        };
    });
    const faceLabels = sheets.map((sheet, i) => {
        const { minX, minY } = bounds([layout.panels[i].polygon]);
        return { text: String.fromCharCode(97 + i), x: minX + sheet.width / 2, y: minY + sheet.height / 2 };
    });
    return {
        faceLabels,
        panels: layout.panels,
        sheetLabels: layout.labels,
        parts: sheets.map((s) => s.part),
        partPaths,
        combinedSheet: true,
        overallSize: bounds(layout.panels.map((p) => p.polygon)),
        assemblyDieline: preview,
        cutPath: combined.map((p) => p.cutPath).join(' '),
        creasePaths: combined.flatMap((p) => p.creasePaths),
        bleedPath: combined.map((p) => p.bleedPath).filter(Boolean).join(' '),
        safePath: safePathFor(layout.panels),
        bleed: ALLOWANCES.bleed,
        dxfBleed: true,
        chipboard: [
            { part: 'base-board', name: sheets[0].name, width: sheets[0].width, height: sheets[0].height, quantity: 1 },
            { part: 'lid-board', name: sheets[3].name, width: sheets[3].width, height: sheets[3].height, quantity: 1 },
        ],
        // Pacdora Info at t = 2: inner 176 x 146 x 37.85, outer 186.3 x 155.3 x 45.45.
        // Expressed in t from that single sample; unverified at other thicknesses.
        sizes: {
            inner: { length: L - 2 * t, width: W - 2 * t, depth: H - ALLOWANCES.turnInShort },
            knife: { length: L, width: W, depth: H },
            outer: {
                length: L + ALLOWANCES.coverWidthExtra(t) + 0.3,
                width: W + ALLOWANCES.coverPanelExtra(t) - 0.2,
                depth: H + ALLOWANCES.coverPanelExtra(t) - 0.05,
            },
            foldOffset: 0,
        },
    };
}
