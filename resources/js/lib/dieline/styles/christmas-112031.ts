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
 * Pacdora 112031 "Christmas eve gift box" — CLOUD COPY.
 * Geometry rebuilt 2026-12-29 edge-to-edge from the Pacdora DXF
 * `christmas_eve_gift_box_packaging_80_80_120_mm.dxf`
 * (80 x 80 x 120 mm, t = 0.5 paper; DXF layers cuts=blue(5),
 * bleeds=green(3), folds=red(1); 81 cut entities = 44 LINE + 37 ARC,
 * 18 fold LINEs, 57 bleed entities = 25 LINE + 32 SPLINE).
 *
 * DXF extents (editor coords: X = dxfX - 30, Y = 343 - dxfY, y down,
 * heart top at Y = 0; DXF itself is y-up with cut x 30..365.5,
 * y 63..343):
 *   cut    335.5 x 280, total length 2417.9303
 *          (browser inspection read 2415.96; the DXF segment sum is
 *          the authority here, crease agrees exactly)
 *   crease total length 1271.4 (exact)
 *   bleed  x 13..338.5, y -3..283 (3 mm offset, but the glue flap is
 *          excluded: bleed left edge is glueX - 3 = 13, not -3),
 *          total length 1490.1064 (spline-approximated offset)
 *
 * What the DXF corrected vs the 2026-12-28 reconstruction:
 *   glue 16 (not 15.5) and the LAST panel is 79.5 (0.5 deduction),
 *   top (heart) flap depth 100, bottom flap depth 60 (not 80/80).
 *   Sweep widths then read: L60 glue 13 (252.5 = 13 + 240 - 0.5),
 *   L100 glue 16 (415.5 = 16 + 400 - 0.5) — the shared Pacdora
 *   L+W glue tiers. t >= 0.6 width 335 => deduction 1.0 there.
 *
 * Exact default construction (all generic rules, no per-size lookup;
 * L = panel width, W = L square, cx = nominal panel centre xl + L/2,
 * also for the narrower last panel):
 *   Panels 80/80/80/79.5 after glue 16; body Y 100..220 (H = 120).
 *   Heart flap (depth 100): waist crease L/2 above the body fold,
 *   waist points cx -/+ L/4; lobe radius L/4, lobe centres
 *   cx -/+ (L/4 - 1) at tipY + L/4, dip where the lobes cross;
 *   waist-to-lobe and waist-to-corner edges are TANGENT lines to the
 *   lobe circle and to the r0.5 relief circle at (cornerX, yTop-0.5).
 *   Odd panels (1,3): enclosed capsule slot width 2, end centres
 *   waistY -/+ 0.3L. Even panels (2,4): open slit width 2 from the
 *   lobe arcs at cx -/+ 1 down to a semicircle centre waistY - 0.2L.
 *   Waist crease spans the waist, split around the capsule on odd
 *   panels, full on even panels.
 *   Bottom flap (depth 60): base inset 0.4, apex (cx, yBot + L/2),
 *   tip edge at yBot + depth, tip-left = cx + (depth - L/2) tan10,
 *   tip-right = (xl + L - 0.4) - depth tan10 (nominal right edge,
 *   so the last flap's tip matches the others). Relief arcs r0.5,
 *   centre (boundaryX, yBot + 0.3), to (boundaryX -/+ 0.4, yBot)
 *   and (boundaryX, yBot - 0.2); vertical creases end at yBot - 0.2,
 *   bottom creases inset 0.4 (last truncated at the sheet edge).
 *   Glue flap: chamfers at 15 degrees, from (glue, yTop) and
 *   (glue, yBot - 0.2) to x = 0. Right sheet edge vertical.
 *   Bleed: 3 mm paper / 5 mm corrugated true offset of the outline
 *   WITHOUT the glue flap (left bleed at glue - bleed). DXF bleed
 *   splines approximate that offset (dip 6.99 vs analytic 7.04), so
 *   bleed is matched on bounds/offset/length, not spline-for-spline.
 *
 * Sweep overall (Pacdora, W = L, H120, t = 0.5): L40 172.5x202,
 * L60 252.5x241, L69.5 293.5x258.63, L80 335.5x280,
 * L100 415.5x317, L120 495.5x354, L160 664.5x432,
 * L189 790.5x488.75, L240 1004.5x588; H sweep height = H + 160
 * at L80. Width (glue tiers + 0.5 deduction) exact at all nine;
 * height exact at seven — top = 1.25L, bottom = 0.7L + allowance
 * tapering 4 -> 0 over L80..120 (see christmas112031BottomDepth);
 * L69.5 (+0.89) and L189 (-0.20) heights are residuals no smooth
 * rule through the other seven reproduces. Crease = 10L + 471.4
 * exact at every swept L; cut residuals +7.0/+4.4/+8.9/+2.0/-0.6
 * at L40/60/69.5/80/100 vs browser readings (L80 DXF cut is
 * 2417.93, browser read 2415.96) — segment geometry away from
 * L80 is NOT DXF-checked.
 * Glue tiers away from L+W = 120/160/200, the deduction step
 * (0.5 at t <= 0.5, 1.0 at t >= 0.6; t < 0.5 and t > 0.8 not read),
 * inner/outer depth offsets
 * (H - 2.2t / H + 1.8t, 110430 pattern; only L/W inner 79.4 /
 * outer 80.4 at t = 0.5 are measured) are assumptions.
 * Materials (inspection): white/kraft/art incl. custom and
 * corrugated N/F/E/custom selectable; B/C/BE/A + double-wall greyed.
 * No Flap Details.
 */

/** Pacdora 112031 has no Flap Details tab. */
export const christmas112031HasFlapDetails = false;

/** Selectable stocks on Pacdora 112031 (inspection 2026-12-28). */
export const christmas112031SelectableStocks = [
    'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
    'art-200g', 'art-350g', 'art-custom',
    'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom',
] as const;

/** Shown greyed / not selectable on Pacdora 112031 — never hide these. */
export const christmas112031GreyedStocks = [
    'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a',
    'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
] as const;

/** Custom thickness ranges (mm). Paper/art ranges are the shared
 * Pacdora ranges; custom corrugated top is an ASSUMPTION (E-flute
 * generic top) — verify per category at min/mid/max on Pacdora. */
export const christmas112031CustomRanges: Record<string, readonly [number, number]> = {
    'white-custom': [0.2, 0.8],
    'kraft-custom': [0.2, 0.8],
    'art-custom': [0.2, 0.5],
    'corrugated-custom': [0.8, 2],
};

/** Glue width by L+W tier (shared Pacdora tiers; exact 13 at
 * L+W = 120 and 16 at L+W = 160/200 from the sweep widths + DXF,
 * other tiers assumed, see header). */
export function christmas112031Glue(L: number, W: number): number {
    const S = Math.ceil(L + W);
    return S < 125 ? 13 : S < 250 ? 16 : S < 300 ? 19
        : S < 350 ? 25 : S < 400 ? 35 : 45;
}

/** Heart (top) flap depth: 1.25L (100 at L80, DXF). With the
 * bottom rule below, overall height = H + 1.95L + extra, matching
 * the Pacdora L sweep (H120) at L40/60/80/100/120/160/240 exactly;
 * L69.5 reads 258.63 vs rule 259.53 (delta +0.89) and L189 reads 488.75 vs rule
 * 488.55 — those two heights are NOT reproduced by any smooth
 * rule through the other seven (see validate.mjs residuals). */
export function christmas112031TopDepth(L: number): number {
    return 1.25 * L;
}

/** Bottom flap depth: 0.7L plus a small-size allowance of 4 mm
 * tapering linearly to 0 at L120 (60 at L80, DXF; 32/46/72/84/
 * 112/168 at L40/60/100/120/160/240 from the sweep heights). */
export function christmas112031BottomDepth(L: number): number {
    return 0.7 * L + Math.max(0, Math.min(4, (110 - L) / 5)); // L90 reading 299.5: allowance still 4 at L90, 2 at L100, 0 at L>=110
}

/** Half the flap-depth total (top + bottom) / 2. */
export function christmas112031FlapDepth(L: number): number {
    return (christmas112031TopDepth(L) + christmas112031BottomDepth(L)) / 2;
}

/** Last-panel width deduction: 0.5 at t = 0.5 (DXF last panel 79.5),
 * 1.0 at t >= 0.6 (overall width 335 vs 335.5 at default size). */
export function christmas112031WidthDeduction(t: number): number {
    return t >= 0.6 ? 1 : 0.5;
}

/** Heart slot/slit width: 2 at t 0.5 paper (DXF), widening with
 * board thickness on flute — Pacdora read ~2.33 at t1 (N),
 * ~2.96 at t1.2 (F), 3.6 at t1.5 (E), fitted as max(2, 2.4t)
 * (2.4 / 2.88 / 3.6 at those thicknesses). */
export function christmas112031SlotWidth(t: number): number {
    return Math.max(2, 2.4 * t);
}

const f = (v: number) => Math.round(v * 10000) / 10000;
const pt = (x: number, y: number): Pt => ({ x: f(x), y: f(y) });
const rectPts = (x: number, y: number, w: number, h: number) =>
    [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];

type XY = [number, number];
/** Tangent point on circle (C, r) from external point P; of the two
 * tangent points pick the one with min/max x, as the DXF does. */
function tangentPoint(P: XY, C: XY, r: number, pick: 'minX' | 'maxX'): XY {
    const dx = P[0] - C[0], dy = P[1] - C[1], d2 = dx * dx + dy * dy;
    const a = (r * r) / d2, b = (r * Math.sqrt(Math.max(d2 - r * r, 0))) / d2;
    const t1: XY = [C[0] + a * dx - b * dy, C[1] + a * dy + b * dx];
    const t2: XY = [C[0] + a * dx + b * dy, C[1] + a * dy - b * dx];
    return (pick === 'minX') === (t1[0] < t2[0]) ? t1 : t2;
}
/** Sampled points along a circular arc (editor coords, y down),
 * angles in degrees, going the signed way from a1 to a2. */
function arcPts(C: XY, r: number, a1: number, a2: number, step = 10): XY[] {
    const n = Math.max(2, Math.ceil(Math.abs(a2 - a1) / step));
    return Array.from({ length: n + 1 }, (_, k) => {
        const a = ((a1 + ((a2 - a1) * k) / n) * Math.PI) / 180;
        return [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)] as XY;
    });
}

// --- True-offset bleed -----------------------------------------------------
// Sample the outline (first subpath; slots excluded), offset every
// vertex outward (miter clamped to bevel), trim self-intersection
// loops keeping the largest, drop vertices inside the outline, clamp
// to bounds. The outline fed in excludes the glue flap (DXF bleed
// left edge is glue - bleed, see header).
function contourPoints(path: string): XY[] {
    const body = path.slice(0, path.indexOf('Z'));
    const toks = body.match(/[MLCA]|-?\d+(?:\.\d+)?/g) ?? [];
    const pts: XY[] = [];
    let i = 0, cmd = '', cur: XY = [0, 0];
    const num = () => parseFloat(toks[i++]);
    while (i < toks.length) {
        if (/[MLCA]/.test(toks[i])) { cmd = toks[i++]; continue; }
        if (cmd === 'M' || cmd === 'L') {
            cur = [num(), num()]; pts.push(cur); cmd = 'L';
        } else if (cmd === 'A') {
            const rx = num(); num(); num(); // ry, rotation (circular arcs only)
            const large = num(), sweep = num(), e: XY = [num(), num()];
            // Centre from endpoints + flags (SVG spec, y-down).
            const dx = (cur[0] - e[0]) / 2, dy = (cur[1] - e[1]) / 2;
            const co = Math.sqrt(Math.max(rx * rx - dx * dx - dy * dy, 0) /
                Math.max(dx * dx + dy * dy, 1e-9)) * (large !== sweep ? 1 : -1);
            const C: XY = [(cur[0] + e[0]) / 2 + co * dy, (cur[1] + e[1]) / 2 - co * dx];
            const a1 = Math.atan2(cur[1] - C[1], cur[0] - C[0]);
            let da = Math.atan2(e[1] - C[1], e[0] - C[0]) - a1;
            if (sweep && da < 0) da += 2 * Math.PI;
            if (!sweep && da > 0) da -= 2 * Math.PI;
            const n = Math.max(2, Math.ceil(Math.abs(da) / (Math.PI / 36))); // 5 deg
            for (let k = 1; k <= n; k++) {
                const a = a1 + (da * k) / n;
                pts.push([C[0] + rx * Math.cos(a), C[1] + rx * Math.sin(a)]);
            }
            cur = e; cmd = 'L';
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
/**
 * Smooth a closed bleed polyline into true SVG arcs/cubics.
 *
 * The bleed offset itself is computed as a dense polyline (sampled
 * outline offset in christmas-112031, SDF marching squares in
 * flip-top-158230), which renders circular bleed as straight-segment
 * polygons. Pacdora's DXF bleed is LINE + SPLINE, so re-emit:
 *   - long / sharp-ended runs stay exact straight L segments,
 *   - sharp vertices (turn >= ~40deg: miter corners, valley tips,
 *     notch corners) stay sharp and split chains,
 *   - a short segment shortcutting across the meeting point of two
 *     arc chains (heart valley dip) is replaced by the fitted
 *     circles' intersection, so the bleed reaches the exact offset
 *     tip instead of chording across it (off-circle shortcut
 *     endpoints are dropped),
 *   - curved chains that fit a circle (residual <= 0.14mm) become a
 *     single true A arc (split at an interior extreme point when the
 *     arc would overshoot the polyline bbox, so extents stay exact),
 *   - remaining curved chains become Catmull-Rom cubics through
 *     Douglas-Peucker-simplified points (eps 0.1mm), tangents from
 *     neighbours / adjacent straight runs, control points clamped to
 *     the chain bbox so extents do not grow.
 * Endpoints of every run are unchanged, so overall size, bleed
 * bounds and length move only by the chord-to-arc difference.
 */
function smoothBleedPath(ptsIn: XY[]): string {
    const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
    const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
    const mul = (a: XY, s: number): XY => [a[0] * s, a[1] * s];
    const vlen = (a: XY) => Math.hypot(a[0], a[1]);
    const unit = (a: XY): XY => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l]; };
    const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
    const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
    const turnAt = (p: XY[], i: number) => {
        const n = p.length, d1 = sub(p[i], p[(i - 1 + n) % n]), d2 = sub(p[(i + 1) % n], p[i]);
        return vlen(d1) && vlen(d2) ? Math.atan2(cross(d1, d2), dot(d1, d2)) : 0;
    };
    // Algebraic (Kasa) circle fit.
    const circleFit = (pts: XY[]) => {
        const n = pts.length;
        let mx = 0, my = 0;
        for (const p of pts) { mx += p[0]; my += p[1]; }
        mx /= n; my /= n;
        let Suu = 0, Svv = 0, Suv = 0, Suuu = 0, Svvv = 0, Suvv = 0, Svuu = 0;
        for (const p of pts) {
            const u = p[0] - mx, v = p[1] - my;
            Suu += u * u; Svv += v * v; Suv += u * v;
            Suuu += u * u * u; Svvv += v * v * v; Suvv += u * v * v; Svuu += v * u * u;
        }
        const det = 2 * (Suu * Svv - Suv * Suv);
        if (Math.abs(det) < 1e-9) return null;
        const uc = (Svv * (Suuu + Suvv) - Suv * (Svvv + Svuu)) / det;
        const vc = (Suu * (Svvv + Svuu) - Suv * (Suuu + Suvv)) / det;
        const c: XY = [mx + uc, my + vc];
        const r = Math.sqrt(Math.max(uc * uc + vc * vc + (Suu + Svv) / n, 0));
        const maxRes = Math.max(...pts.map((p) => Math.abs(vlen(sub(p, c)) - r)));
        return { c, r, maxRes };
    };

    let pts = ptsIn.filter((p, i, a) => i === 0 || vlen(sub(p, a[i - 1])) > 0.01);
    if (pts.length > 1 && vlen(sub(pts[pts.length - 1], pts[0])) <= 0.01) pts.pop();
    if (pts.length < 3) return 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
    // Drop collinear intermediates (straight runs keep exact endpoints).
    for (let guard = 0; guard < 4; guard++) {
        const keep = pts.map((p, i) => {
            const n = pts.length, a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
            const d = sub(b, a), dev = Math.abs(cross(d, sub(p, a))) / (vlen(d) || 1);
            return !(dev < 0.005 && dot(sub(p, a), sub(b, p)) > 0);
        });
        if (keep.every(Boolean)) break;
        pts = pts.filter((_, i) => keep[i]);
    }
    // Valley tips (see header): insert fitted-circle intersections.
    const insertedTips: XY[] = [];
    for (let guard = 0; guard < 16; guard++) {
        const n = pts.length;
        let inserted = false;
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, segLen = vlen(sub(pts[j], pts[i]));
            if (segLen < 0.7 || segLen > 4) continue;
            const segMid = mul(add(pts[i], pts[j]), 0.5);
            if (insertedTips.some((q) => vlen(sub(q, segMid)) < 4)) continue;
            const t1 = turnAt(pts, i), t2 = turnAt(pts, j);
            if (Math.abs(t1) < 0.9) continue;
            if (Math.abs(t2) >= 0.35 && Math.sign(t1) !== Math.sign(t2)) continue;
            const before: XY[] = [], after: XY[] = [];
            for (let k = 1; k <= 9; k++) before.push(pts[(i - k + n * 2) % n]);
            for (let k = 1; k <= 9; k++) after.push(pts[(j + k) % n]);
            const fb = circleFit(before), fa = circleFit(after);
            if (!fb || !fa || fb.maxRes > 0.08 || fa.maxRes > 0.08) continue;
            if (fb.r < 2 || fa.r < 2 || fb.r > 600 || fa.r > 600) continue;
            const d = sub(fa.c, fb.c), dist = vlen(d);
            if (!dist || dist > fb.r + fa.r || dist < Math.abs(fb.r - fa.r)) continue;
            const a = (fb.r * fb.r - fa.r * fa.r + dist * dist) / (2 * dist);
            const h2 = fb.r * fb.r - a * a;
            if (h2 < 0) continue;
            const h = Math.sqrt(h2), base = add(fb.c, mul(d, a / dist));
            const perp: XY = [-d[1] / dist, d[0] / dist];
            const tip = [add(base, mul(perp, h)), add(base, mul(perp, -h))]
                .sort((x, y) => vlen(sub(x, segMid)) - vlen(sub(y, segMid)))[0];
            if (vlen(sub(tip, segMid)) < 0.12 || vlen(sub(tip, segMid)) > 2.2) continue;
            // Drop shortcut endpoints that sit off their fitted circle
            // (keeping them would loop back across the tip).
            const dropI = Math.abs(vlen(sub(pts[i], fb.c)) - fb.r) > 0.15;
            const dropJ = Math.abs(vlen(sub(pts[j], fa.c)) - fa.r) > 0.15;
            const replacement: XY[] = [
                ...(dropI ? [] : [pts[i]]), tip, ...(dropJ ? [] : [pts[j]])];
            if (j === 0) pts = [...replacement.slice(1), ...pts.slice(1, i), replacement[0]];
            else pts.splice(i, 2, ...replacement);
            insertedTips.push(tip);
            inserted = true;
            break;
        }
        if (!inserted) break;
    }

    const n = pts.length;
    const segLen = pts.map((p, i) => vlen(sub(pts[(i + 1) % n], p)));
    const turns = pts.map((_, i) => turnAt(pts, i));
    const SHARP = 0.7; // ~40 degrees
    const isStraight = segLen.map((l, i) => l >= 15
        || (l >= 6 && Math.max(Math.abs(turns[i]), Math.abs(turns[(i + 1) % n])) >= 0.52)
        || (l >= 4.5 && Math.max(Math.abs(turns[i]), Math.abs(turns[(i + 1) % n])) >= SHARP));
    let start = isStraight.findIndex(Boolean);
    if (start < 0) start = 0;
    const order = Array.from({ length: n }, (_, k) => (start + k) % n);
    let d = `M${f(pts[order[0]][0])} ${f(pts[order[0]][1])}`;
    const L2 = (p: XY) => `L${f(p[0])} ${f(p[1])}`;

    // One true arc for a chain, or null. `exceed` = how far the arc
    // bulges past the chain points' bbox (analytic extremes).
    const tryArc = (ch: XY[]) => {
        if (ch.length < 3) return null;
        const a = ch[0], b = ch[ch.length - 1], ab = sub(b, a), abl = vlen(ab) || 1;
        const fit = circleFit(ch);
        if (!fit || fit.r < 1 || fit.r > 800 || fit.r < abl / 2) return null;
        const mid = mul(add(a, b), 0.5), chord = abl / 2;
        const h = Math.sqrt(Math.max(fit.r * fit.r - chord * chord, 0));
        const perp: XY = [-ab[1] / abl, ab[0] / abl];
        const c = [add(mid, mul(perp, h)), add(mid, mul(perp, -h))]
            .sort((x, y) => vlen(sub(x, fit.c)) - vlen(sub(y, fit.c)))[0];
        const maxRes = Math.max(...ch.map((p) => Math.abs(vlen(sub(p, c)) - fit.r)));
        if (maxRes > 0.14) return null;
        const a1 = Math.atan2(a[1] - c[1], a[0] - c[0]);
        let da = Math.atan2(b[1] - c[1], b[0] - c[0]) - a1;
        const mchain = ch[Math.floor(ch.length / 2)];
        const dirSign = Math.sign(cross(sub(a, c), sub(mchain, c))) || 1;
        while (dirSign > 0 && da < 0) da += 2 * Math.PI;
        while (dirSign < 0 && da > 0) da -= 2 * Math.PI;
        if (Math.abs(da) <= 0.05 || Math.abs(da) >= Math.PI * 1.9) return null;
        const xs = ch.map((p) => p[0]), ys = ch.map((p) => p[1]);
        let exceed = 0;
        for (const ang of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
            let rel = ang - a1;
            while (rel < -Math.PI) rel += 2 * Math.PI;
            while (rel > Math.PI) rel -= 2 * Math.PI;
            if (da > 0 ? (rel < 0 || rel > da) : (rel > 0 || rel < da)) continue;
            const q: XY = [c[0] + fit.r * Math.cos(ang), c[1] + fit.r * Math.sin(ang)];
            exceed = Math.max(exceed, Math.min(...xs) - q[0], q[0] - Math.max(...xs),
                Math.min(...ys) - q[1], q[1] - Math.max(...ys));
        }
        return {
            exceed,
            str: `A${f(fit.r)} ${f(fit.r)} 0 ${Math.abs(da) > Math.PI ? 1 : 0} ${da > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}`,
        };
    };
    // Emit chain as arc(s); split at an interior extreme point when
    // the single arc would overshoot the bbox. Returns false if the
    // chain does not fit a circle.
    const emitArc = (ch: XY[]): boolean => {
        const info = tryArc(ch);
        if (!info) return false;
        if (info.exceed > 0.01 && ch.length >= 6) {
            const extremes = [
                ch.reduce((m, p, i) => (p[0] < ch[m][0] ? i : m), 0),
                ch.reduce((m, p, i) => (p[0] > ch[m][0] ? i : m), 0),
                ch.reduce((m, p, i) => (p[1] < ch[m][1] ? i : m), 0),
                ch.reduce((m, p, i) => (p[1] > ch[m][1] ? i : m), 0),
            ];
            for (const e of extremes) {
                if (e < 2 || e > ch.length - 3) continue;
                const left = tryArc(ch.slice(0, e + 1)), right = tryArc(ch.slice(e));
                if (left && right && Math.max(left.exceed, right.exceed) < info.exceed) {
                    d += left.str + right.str;
                    return true;
                }
            }
        }
        d += info.str;
        return true;
    };

    const emitChain = (chainIdx: number[], prevDir: XY | null, nextDir: XY | null) => {
        const chain = chainIdx.map((i) => pts[i]);
        if (chain.length < 2) return;
        if (chain.length === 2) { d += L2(chain[1]); return; }
        const a = chain[0], b = chain[chain.length - 1], ab = sub(b, a);
        if (chain.every((p) => Math.abs(cross(ab, sub(p, a))) / (vlen(ab) || 1) < 0.02)) {
            d += L2(b);
            return;
        }
        if (emitArc(chain)) return;
        // Transition point(s) off the circle: trim one at either end,
        // emitted as a tangent L, and arc the rest.
        if (chain.length >= 6) {
            for (const [ts, te] of [[1, 0], [0, 1], [1, 1]] as const) {
                const ch = chain.slice(ts, chain.length - te);
                const saved = d;
                if (ts) d += L2(ch[0]);
                if (emitArc(ch)) {
                    if (te) d += L2(chain[chain.length - 1]);
                    return;
                }
                d = saved;
            }
        }
        // Catmull-Rom cubics through simplified points.
        const dp = (p2: XY[], eps: number): XY[] => {
            if (p2.length < 3) return p2;
            const aa = p2[0], bb = p2[p2.length - 1], aab = sub(bb, aa), l = vlen(aab) || 1;
            let idx = -1, md = 0;
            for (let i = 1; i < p2.length - 1; i++) {
                const dd = Math.abs(cross(aab, sub(p2[i], aa))) / l;
                if (dd > md) { md = dd; idx = i; }
            }
            return md <= eps ? [aa, bb]
                : [...dp(p2.slice(0, idx + 1), eps).slice(0, -1), ...dp(p2.slice(idx), eps)];
        };
        const simp = dp(chain, 0.1);
        const ch2 = simp.length >= 2 ? simp : chain;
        const tang = ch2.map((_, i) => i === 0
            ? (prevDir ?? unit(sub(ch2[1], ch2[0])))
            : i === ch2.length - 1
                ? (nextDir ?? unit(sub(ch2[ch2.length - 1], ch2[ch2.length - 2])))
                : unit(sub(ch2[i + 1], ch2[i - 1])));
        const xs = ch2.map((v) => v[0]), ys = ch2.map((v) => v[1]);
        const clampPt = (v: XY): XY => [
            Math.max(Math.min(...xs) - 0.005, Math.min(Math.max(...xs) + 0.005, v[0])),
            Math.max(Math.min(...ys) - 0.005, Math.min(Math.max(...ys) + 0.005, v[1]))];
        for (let i = 0; i < ch2.length - 1; i++) {
            const p = ch2[i], q = ch2[i + 1], l = vlen(sub(q, p));
            const c1 = clampPt(add(p, mul(tang[i], l / 3)));
            const c2 = clampPt(sub(q, mul(tang[i + 1], l / 3)));
            d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(q[0])} ${f(q[1])}`;
        }
    };

    let k = 0;
    while (k < n) {
        const si = order[k];
        if (isStraight[si]) { d += L2(pts[(si + 1) % n]); k++; continue; }
        const chain = [si];
        let j = k;
        while (j < n) {
            const cur = order[j];
            chain.push((cur + 1) % n);
            if (j + 1 >= n) break;
            if (isStraight[order[j + 1]]) break;
            if (Math.abs(turns[(cur + 1) % n]) >= SHARP) break;
            j++;
        }
        const prevSeg = order[(k - 1 + n) % n];
        const startPt = pts[si], endPt = pts[chain[chain.length - 1]];
        const prevDir = Math.abs(turns[si]) >= SHARP ? null : unit(sub(startPt, pts[prevSeg]));
        const endIdx = chain[chain.length - 1];
        const nextSeg = order[(j + 1) % n];
        const nextDir = Math.abs(turns[endIdx]) >= SHARP
            ? null : unit(sub(pts[(nextSeg + 1) % n], endPt));
        emitChain(chain, prevDir, nextDir);
        k = j + 1;
    }
    return d + 'Z';
}

function offsetBleedPath(outline: string, B: number, minX: number, width: number, height: number): string {
    const cut = contourPoints(outline);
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
        const scale = B / Math.max(ml / 2, 0.4);
        if (scale > 2.5 * B) {
            pts.push([cur[0] + n1[0] * B, cur[1] + n1[1] * B]);
            pts.push([cur[0] + n2[0] * B, cur[1] + n2[1] * B]);
        } else pts.push([cur[0] + mx / ml * scale, cur[1] + my / ml * scale]);
    }
    pts = trimLoops(pts);
    // True-offset boundary points are never closer than B to the
    // outline; drop spike vertices inside that distance (the dip
    // between lobes and the bottom-left relief otherwise leave
    // small loops the trimmer cannot see). Bridge points between
    // neighbouring lobes sit at ~B, so keep a 0.1 tolerance.
    const distToCut = (q: XY) => Math.min(...cut.map((p, j) => {
        const n = cut[(j + 1) % cut.length];
        const dx = n[0] - p[0], dy = n[1] - p[1];
        const u = Math.max(0, Math.min(1,
            ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / Math.max(dx * dx + dy * dy, 1e-9)));
        return Math.hypot(q[0] - p[0] - u * dx, q[1] - p[1] - u * dy);
    }));
    pts = trimLoops(pts.filter((q) => distToCut(q) >= B - 0.1));
    for (let guard = 0; guard < 8; guard++) {
        const kept = pts.filter((q) => !insidePoly(q, cut));
        if (kept.length === pts.length || kept.length < 3) break;
        pts = trimLoops(kept);
    }
    pts = pts.map(([x, y]): XY => [
        Math.max(minX, Math.min(width + B, x)), Math.max(-B, Math.min(height + B, y))]);
    pts = trimLoops(pts.filter((q, j) => j === 0 ||
        Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]) > 0.01));
    return smoothBleedPath(pts);
}

export function generateChristmas112031(params: BoxParams): DielineResult {
    // Params may be inches; all geometry below is mm (as in the
    // sibling generators), so convert L/W/H/thickness at entry.
    // No Flap Details on this box, so no flapSizes to convert.
    const toMm = (v: number) => (params.unit === 'in' ? Math.round(v * 25.4 * 10000) / 10000 : v);
    const L = toMm(params.length), W = L, H = toMm(params.depth); // W = L square
    const t = toMm(params.thickness);
    const stock = params.measuredEditorStock ?? '';
    const corrugated = stock ? stock.startsWith('corrugated') : t > 0.55;
    const bleed = corrugated ? 5 : 3;

    const glue = christmas112031Glue(L, W);
    const deduction = christmas112031WidthDeduction(t);
    const pw = [L, L, L, L - deduction]; // last panel narrower (DXF)
    const xs = [glue, glue + L, glue + 2 * L, glue + 3 * L];
    const width = f(glue + 4 * L - deduction);
    const topDepth = christmas112031TopDepth(L);
    const bottomDepth = christmas112031BottomDepth(L);
    const yTop = topDepth;              // body top crease
    const yBot = yTop + H;              // body bottom crease
    const height = f(yBot + bottomDepth);
    const waistY = yTop - L / 2;        // heart waist crease (DXF)
    // Corner relief r0.5 on paper (DXF); Pacdora drops the relief
    // entirely on corrugated flute (sharp corners).
    const relief = corrugated ? 0 : 0.5;
    const slotR = christmas112031SlotWidth(t) / 2;
    const tan10 = Math.tan(Math.PI / 18), tan15 = Math.tan(Math.PI / 12);
    const L2 = (p: XY) => `L${f(p[0])} ${f(p[1])}`;
    const arc = (r: number, sweep: 0 | 1, p: XY) => r === 0 ? L2(p) :
        `A${f(r)} ${f(r)} 0 0 ${sweep} ${f(p[0])} ${f(p[1])}`;

    // Heart top flap for panel i, traversed left corner -> right corner.
    const heartFlap = (i: number) => {
        const xl = xs[i], xr = xl + pw[i], cx = xl + L / 2;
        const r = L / 4, off = r - 1;               // lobe radius / centre offset
        const cy = r;                               // lobe centre Y (tip at 0)
        const cL: XY = [cx - off, cy], cR: XY = [cx + off, cy];
        const waistL: XY = [cx - L / 4, waistY], waistR: XY = [cx + L / 4, waistY];
        const relL = tangentPoint(waistL, [xl, yTop - relief], relief, 'maxX');
        // Last panel: DXF relief point is the nominal-panel tangent
        // point shifted left by the deduction (335.0514, 99.7208).
        const relRraw = tangentPoint(waistR, [xl + L, yTop - relief], relief, 'minX');
        const relR: XY = [relRraw[0] - (i === 3 ? deduction : 0), relRraw[1]];
        const tanL = tangentPoint(waistL, cL, r, 'minX');
        const tanR = tangentPoint(waistR, cR, r, 'maxX');
        const dip: XY = [cx, cy - Math.sqrt(Math.max(r * r - off * off, 0))];
        const odd = i % 2 === 0; // panels 1,3 capsule slot; 2,4 open slit
        let mid: string, midPts: XY[];
        if (odd) {
            mid = arc(r, 1, [cL[0], 0]) + arc(r, 1, dip) +
                arc(r, 1, [cR[0], 0]) + arc(r, 1, tanR);
            midPts = [...arcPts(cL, r, Math.atan2(tanL[1] - cy, tanL[0] - cL[0]) * 180 / Math.PI, 270),
                ...arcPts(cL, r, 270, 360 - Math.asin(Math.sqrt(Math.max(r * r - off * off, 0)) / r) * 180 / Math.PI),
                ...arcPts(cR, r, 180 + Math.asin(Math.sqrt(Math.max(r * r - off * off, 0)) / r) * 180 / Math.PI, 270),
                ...arcPts(cR, r, 270, 360 + Math.atan2(tanR[1] - cy, tanR[0] - cR[0]) * 180 / Math.PI)];
        } else {
            // Slit sides at cx -/+ 1 meet the lobe arcs; semicircle
            // bottom centre waistY - 0.2L, radius 1 (DXF).
            const slitY = cy - Math.sqrt(Math.max(r * r - (off - slotR) ** 2, 0));
            const slitBot = waistY - 0.2 * L;
            mid = arc(r, 1, [cL[0], 0]) + arc(r, 1, [cx - slotR, slitY]) +
                L2([cx - slotR, slitBot]) + arc(slotR, 0, [cx + slotR, slitBot]) +
                L2([cx + slotR, slitY]) + arc(r, 1, [cR[0], 0]) + arc(r, 1, tanR);
            midPts = [...arcPts(cL, r, Math.atan2(tanL[1] - cy, tanL[0] - cL[0]) * 180 / Math.PI, 270),
                ...arcPts(cL, r, 270, 360 - Math.asin(Math.sqrt(Math.max(r * r - (off - slotR) ** 2, 0)) / r) * 180 / Math.PI),
                [cx - slotR, slitBot], [cx, slitBot + slotR], [cx + slotR, slitBot], [cx + slotR, slitY],
                ...arcPts(cR, r, 180 + Math.asin(Math.sqrt(Math.max(r * r - (off - slotR) ** 2, 0)) / r) * 180 / Math.PI, 270),
                ...arcPts(cR, r, 270, 360 + Math.atan2(tanR[1] - cy, tanR[0] - cR[0]) * 180 / Math.PI)];
        }
        const seg = arc(relief, 0, relL) + L2(waistL) + L2(tanL) + mid +
            L2(waistR) + L2(relR) + arc(relief, 0, [xr, yTop]);
        // Bleed outline ignores the slit: DXF bleed dips smooth at
        // the lobe crossing on even panels too (dip y 7.02 vs 6.99).
        const bleedSeg = arc(relief, 0, relL) + L2(waistL) + L2(tanL) +
            arc(r, 1, [cL[0], 0]) + arc(r, 1, dip) +
            arc(r, 1, [cR[0], 0]) + arc(r, 1, tanR) +
            L2(waistR) + L2(relR) + arc(relief, 0, [xr, yTop]);
        const slot = odd
            ? `M${f(cx - slotR)} ${f(waistY - 0.3 * L)}` +
              arc(slotR, 1, [cx + slotR, waistY - 0.3 * L]) +
              L2([cx + slotR, waistY + 0.3 * L]) +
              arc(slotR, 1, [cx - slotR, waistY + 0.3 * L]) + 'Z'
            : '';
        const poly: Pt[] = [[xl, yTop] as XY, relL, waistL, tanL, ...midPts,
            waistR, relR, [xr, yTop] as XY].map(([x, y]) => pt(x, y));
        // 3D split at the waist crease (2D paths above are untouched):
        // the lower trapezoid is the roof flap, the heart above the
        // waist is the upright crown. The odd panels' capsule slot
        // crosses the waist, so each half carries its half as a hole
        // (stopped 0.02 short of the waist edge so the hole stays
        // strictly inside its panel); the even panels' open slit is
        // already in the crown outline via midPts.
        const lowerPoly: Pt[] = [[xl, yTop] as XY, relL, waistL, waistR,
            relR, [xr, yTop] as XY].map(([x, y]) => pt(x, y));
        const crownPoly: Pt[] = [waistL, tanL, ...midPts, waistR]
            .map(([x, y]) => pt(x, y));
        const eps = 0.02;
        const lowerHole: Pt[] | undefined = odd ? [
            [cx - slotR, waistY + eps] as XY,
            [cx - slotR, waistY + 0.3 * L] as XY,
            ...arcPts([cx, waistY + 0.3 * L], slotR, 180, 0, 30),
            [cx + slotR, waistY + eps] as XY,
        ].map(([x, y]) => pt(x, y)).reverse() : undefined; // winding = crown hole / panel
        const crownHole: Pt[] | undefined = odd ? [
            [cx - slotR, waistY - eps] as XY,
            [cx - slotR, waistY - 0.3 * L] as XY,
            ...arcPts([cx, waistY - 0.3 * L], slotR, 180, 360, 30),
            [cx + slotR, waistY - eps] as XY,
        ].map(([x, y]) => pt(x, y)) : undefined;
        const waistCreases = odd
            ? [`M${f(waistL[0])} ${f(waistY)}L${f(cx - slotR)} ${f(waistY)}`,
               `M${f(cx + slotR)} ${f(waistY)}L${f(waistR[0])} ${f(waistY)}`]
            : [`M${f(waistL[0])} ${f(waistY)}L${f(waistR[0])} ${f(waistY)}`];
        return { seg, bleedSeg, slot, poly, lowerPoly, crownPoly,
            lowerHole, crownHole, waistL, waistR, waistCreases };
    };

    // Bottom flap for panel i, traversed right base -> left base
    // (the outline runs right-to-left along the bottom, DXF order).
    const bottomFlap = (i: number) => {
        const xl = xs[i], cx = xl + L / 2;
        const baseR: XY = [Math.min(xl + pw[i], xl + L - 0.4), yBot];
        const tipY = yBot + bottomDepth;
        const tipR: XY = [xl + L - 0.4 - bottomDepth * tan10, tipY];
        const tipL: XY = [cx + (bottomDepth - L / 2) * tan10, tipY];
        const apex: XY = [cx, yBot + L / 2];
        const baseL: XY = [xl + 0.4, yBot];
        const seg = L2(tipR) + L2(tipL) + L2(apex) + L2(baseL) +
            arc(relief, 0, [xl, yBot - 0.2]) +
            (i > 0 ? arc(relief, 0, [xl - 0.4, yBot]) : '');
        // Winding matches the walls/hearts (positive signed area in
        // editor coords) so the panel face normal agrees with
        // side:'outside'; the reverse order read as inside-out in
        // the inside view. Point order only — 2D paths unchanged.
        const poly: Pt[] = [baseR, tipR, tipL, apex, baseL].map(([x, y]) => pt(x, y));
        return { seg, poly };
    };

    const hearts = [0, 1, 2, 3].map(heartFlap);
    const bottoms = [0, 1, 2, 3].map(bottomFlap);
    const chamfer = glue * tan15; // glue flap end chamfers, 15 degrees

    // Outline without glue/slots — the shape Pacdora offsets for bleed.
    const bleedOutline =
        `M${f(glue)} ${f(yTop)}` + hearts.map((h) => h.bleedSeg).join('') +
        L2([width, yBot]) + [3, 2, 1, 0].map((i) => bottoms[i].seg).join('') +
        L2([glue, yBot]) + 'Z';
    const cutPath =
        `M${f(glue)} ${f(yTop)}` + hearts.map((h) => h.seg).join('') +
        L2([width, yBot]) + [3, 2, 1, 0].map((i) => bottoms[i].seg).join('') +
        L2([0, yBot - 0.2 - chamfer]) + L2([0, yTop + chamfer]) + 'Z' +
        hearts.map((h) => h.slot).join('');

    const creasePaths = [
        // Top flap creases per panel.
        ...[0, 1, 2, 3].map((i) => `M${f(xs[i])} ${f(yTop)}L${f(xs[i] + pw[i])} ${f(yTop)}`),
        // Vertical panel creases, ending 0.2 above the bottom fold.
        ...xs.map((x) => `M${f(x)} ${f(yTop)}L${f(x)} ${f(yBot - 0.2)}`),
        // Bottom flap creases, inset 0.4 (last truncated at sheet edge).
        ...[0, 1, 2, 3].map((i) =>
            `M${f(xs[i] + 0.4)} ${f(yBot)}L${f(Math.min(xs[i] + pw[i], xs[i] + L - 0.4))} ${f(yBot)}`),
        // Heart waist creases.
        ...hearts.flatMap((h) => h.waistCreases),
    ];

    const bleedPath = offsetBleedPath(bleedOutline, bleed, glue - bleed, width, height);

    // --- 3D panels: 4-wall tube + glue + button bottom + heart crown ---
    // Closed state (Pacdora): the heart flap is NOT folded flat. Its
    // lower trapezoid (depth L/2) folds 90 in to a flat roof whose
    // waist edge lands on the box centre line, and the heart above
    // the waist crease reverse-folds -90, so the crown stands upright
    // in the centre plane, 0.75L above the roof. Opposite crowns are
    // coplanar (separated by stackLayer + a 0.4 deg outward bias);
    // the perpendicular pair crosses them at the centre axis, where
    // the even crowns' open slit (down to 0.2L above the waist) lets
    // the odd crowns through and the odd capsule slot (0.3L each side
    // of the waist) lets the even crowns' base strip through — the
    // interlock. Stages run that order: odd hearts first, then the
    // even hearts thread over them; each crown reverse-folds in step
    // with its roof flap, so it stays upright while travelling in
    // instead of sweeping flat across the opposite flap. Roof
    // trapezoids overlap each other, hence stackLayers (odd under,
    // even over). The button bottom folds flat at 90 in pinwheel
    // order, layered 0..3 so the overlapping tips do not z-fight.
    const wall = (i: number): Panel => ({
        id: `wall-${i + 1}`, name: ['Front', 'Side', 'Back', 'Side'][i],
        polygon: rectPts(xs[i], yTop, pw[i], H),
        parentId: i ? `wall-${i}` : undefined,
        hinge: i ? { a: pt(xs[i], yTop), b: pt(xs[i], yBot) } : undefined,
        foldAngle: i ? 90 : 0, foldStage: [0, 0.25], side: 'outside',
    } as Panel);
    const panels: Panel[] = [
        wall(0), wall(1), wall(2), wall(3),
        {
            id: 'glue', name: 'Glue flap',
            // Positive winding like every other panel (see bottomFlap).
            polygon: [pt(glue, yBot - 0.2), pt(0, yBot - 0.2 - chamfer),
                pt(0, yTop + chamfer), pt(glue, yTop)],
            parentId: 'wall-1', hinge: { a: pt(glue, yTop), b: pt(glue, yBot) },
            foldAngle: 90, foldStage: [0.1, 0.3], side: 'outside',
        } as Panel,
        ...bottoms.map((b, i) => ({
            id: `button-${i + 1}`, name: 'Bottom flap', polygon: b.poly,
            parentId: `wall-${i + 1}`,
            hinge: { a: pt(xs[i], yBot), b: pt(xs[i] + pw[i], yBot) },
            foldAngle: 90, foldStage: [f(0.25 + 0.05 * i), f(0.45 + 0.05 * i)],
            // Layered pinwheel: each later flap sits a bias step
            // inside the previous one, tips rising into the box.
            foldBiasDeg: 0.25 * i,
            stackLayer: i, stackFade: [0.2, 0.8], side: 'outside',
        } as Panel)),
        ...hearts.flatMap((h, i) => {
            const odd = i % 2 === 0;
            const stage: [number, number] = odd ? [0.52, 0.8] : [0.72, 1];
            const layer = [3, 1, 2, 0][i];
            // Roof layering bias: deeper layers dip a step further
            // in; the crown reverse-folds by the same total, so it
            // still stands vertical.
            const roofAngle = 90 + 0.15 * layer;
            return [{
                id: `heart-${i + 1}`, name: 'Heart roof flap',
                polygon: h.lowerPoly,
                holes: h.lowerHole ? [h.lowerHole] : undefined,
                parentId: `wall-${i + 1}`,
                hinge: { a: pt(xs[i], yTop), b: pt(xs[i] + pw[i], yTop) },
                foldAngle: roofAngle, foldStage: stage,
                stackLayer: layer, stackFade: [0.2, 0.8],
                side: 'outside',
            } as Panel, {
                id: `heart-crown-${i + 1}`, name: 'Heart crown',
                polygon: h.crownPoly,
                holes: h.crownHole ? [h.crownHole] : undefined,
                parentId: `heart-${i + 1}`, faceOf: `heart-${i + 1}`,
                hinge: { a: pt(h.waistL[0], h.waistL[1]),
                    b: pt(h.waistR[0], h.waistR[1]) },
                // Reverse fold at the waist: upright, not flat.
                foldAngle: -roofAngle, foldStage: stage, foldBiasDeg: -0.4,
                stackLayer: odd ? (i === 0 ? 0 : 1) : (i === 1 ? 0 : 1),
                stackFade: [0, 0.5], side: 'outside',
            } as Panel];
        }),
    ];

    return {
        panels,
        cutPath, creasePaths, bleedPath, safePath: safePathFor(panels), bleed,
        overallSize: { width, height },
        sizes: {
            inner: { length: f(L - 1.2 * t), width: f(W - 1.2 * t), depth: f(H - 2.2 * t) },
            knife: { length: L, width: W, depth: H },
            outer: { length: f(L + 0.8 * t), width: f(W + 0.8 * t), depth: f(H + 1.8 * t) },
            foldOffset: 0,
        },
    } as DielineResult;
}
