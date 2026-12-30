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
 * Pacdora 158230 "Flip-top lock box" — CLOUD COPY, rebuilt 2026-12-29 from
 * the Pacdora DXF flip-top_lock_box_50.6_11.1_91.6_mm.dxf (default
 * 50.6 x 11.1 x 91.6, 350g, t=0.5) plus the 2026-12-28 inspection.
 * No PC changes, no commit/push.
 *
 * DXF (layers cuts/folds/bleeds; 61 cut lines + 17 cut arcs, 11 fold
 * lines, 30 bleed lines + 17 bleed splines), normalised to editor
 * coordinates (x right, y down, origin at cut bbox top-left; DXF is y-up
 * with cut bbox x 30..203, y 63..237.6195):
 *   cut extent 173 x 174.6195, cut length 877.97, crease 622.88,
 *   bleed extent 179 x 180.6195 (cut bbox +/- 3), bleed length 743.15.
 * The inspected editor cut length was 877.66, 0.31 below the DXF sum;
 * this generator matches the DXF entity sum. Crease matches both.
 *
 * Layout measured from the DXF (NOT the earlier assumed layout):
 * five panels across, main panel first —
 *   [main L][side W][front L][side W-a][liner L-t]
 *   width = 3L + 2W - a - t = 173 at default, where the side-2
 * deduction a is stepped (0.5 at t<=0.55, 1.0 at t>=0.8 in the
 * 2026-12-28 material sweep; threshold fitted at t>=0.6, the same
 * step read on 112031). That width formula is exact at every swept
 * size (60x11.1, 60x20) and material/custom row (white/kraft/art
 * grades, custom white t0.2/0.8, N/F/E flute).
 * Main panel carries, top to bottom: lock tongue, lid front (D1),
 * lid top (W2), body (H), bottom flap + tuck (C). Side/front panels are
 * inset t top/bottom from the body, the liner 2t. Front panel has an
 * open-top window notch (width X at the top edge, depth Y, sides tapered
 * T degrees, corner radius R) and a lock slot below it. Dust flaps hang
 * below both side panels; easy-open perforations run down the front
 * panel's left fold and the liner fold.
 *
 * Tongue: diagonal sides at 60 degrees of length L/2 from the tongue
 * fold, arcs of radius L/2 centred on the fold, tip arc radius D6 whose
 * centre is D6 below the top; the fold height
 *   D6/2 + sqrt((L/2)^2 - 3*D6^2/4) = 28.5695 at default
 * is exactly where those arcs meet at y = D6/2.
 * Lock slot: chord L2, sagitta D3-D4, side lines dropping D4 over a run
 * of L2 each side (outer width 3*L2), arc top D2 below the window.
 * Dust root (side 1): diagonal from (x1+AX, frontBot+AS) tangent to the
 * R arc centred (x1+R, bodyBot); side 2 outer diagonal insets AX-t.
 * Easy-open: segments X1 with gaps X2, centred on the panel height
 * (7 segments at default, margins 6.3 top/bottom); `offset` equals t in
 * the DXF (segments lie on the fold), so deviations from t shift the
 * pattern. ATT/CT are zero in the DXF and act as extra offsets.
 *
 * Overall height = tongue + D1 + W2 + H + (W - V) + C, with the bottom
 * allowance V stepped in t (flipTop158230BottomAllowance): paper
 * t<=0.5 V = 1.5t rounded to 0.05 (ties down), t>0.5
 * V = max(0.2, t-0.5), and the tuck default C steps +0.5 at t>=1.5.
 * With D6 = ceil(L/6) (9 at L50.6, 10 at L60) that height is exact
 * (to the displayed 0.01) at every swept row: 60x11.1x91.6,
 * 60x20x91.6, 60x20x100 and all material/custom rows above. The
 * t thresholds between swept points (0.5/0.55, 0.55/0.8, 1.2/1.5)
 * are fitted, not probed; cut/crease/inner/outer away from the
 * default size/material were not swept, so those stay fitted.
 * Bleed is 3 on paper/art and 5 on corrugated (stock identity via
 * measuredEditorStock; thickness-only fallback t>0.8).
 */

export interface FlipTop158230Dims { L: number; W: number; H: number }

/** Pacdora dimension limits: Lmin 20, Wmin 10.6, W <= L, H >= 1.2L. */
export function clampFlipTop158230Dims(L: number, W: number, H: number): FlipTop158230Dims {
    const l = Math.max(20, L);
    const w = Math.min(l, Math.max(10.6, W));
    const h = Math.max(1.2 * l, H);
    return { L: l, W: w, H: h };
}

/** Side-2 panel deduction: 0.5 on paper (t<=0.55 swept), 1.0 thick
 * (t>=0.8 swept); step fitted at t>=0.6 as read on 112031. */
export function flipTop158230SideDeduction(t: number): number {
    return t >= 0.6 ? 1 : 0.5;
}

/** Bottom-flap allowance V (bottom depth = W - V): paper t<=0.5
 * V = 1.5t rounded to the nearest 0.05, ties down (exact at every
 * swept paper grade and custom t0.2); t>0.5 V = max(0.2, t-0.5)
 * (exact at white 400g t0.55, custom t0.8, N t1, F t1.2; E t1.5
 * also needs the +0.5 tuck-C step in the flap defaults). */
export function flipTop158230BottomAllowance(t: number): number {
    // + (t-0.5) compensates lid W2 = W+(t-0.5) (Pacdora flap reading
    // 2026-12-29) so overall height stays exact at flute rows.
    if (t > 0.5) {
        // Pacdora custom-corrugated sweep 2026-12-29: height at t0.9 is
        // 175.02, 0.05 above the smooth formula (t0.8 175.07, t1.0
        // 174.87 exact) — allowance steps down 0.05 in t in [0.85,0.95).
        const step = t >= 0.85 && t < 0.95 ? 0.05 : 0;
        return (t < 0.6 ? 0.2 : Math.max(0.25, t - 0.5)) + (t - 0.5) - step;
    }
    return Math.ceil(1.5 * t / 0.05 - 0.5 - 1e-6) * 0.05;
}

/** Pacdora Flap Details defaults for 158230. Fitted to the 2026-12-29
 * dimension sweep (16 rows, fixture workspace/newboxes/flip-sweep/):
 * every changed flap value below is exact on all swept rows. Tier
 * boundaries are midpoints between swept sizes (fitted, not probed):
 * L tiers 35/55/90 (C, dust A base), E tiers 35/45/70, S at L70,
 * AX/AS/ATT at W25, NX/NY/AR at W40. Formulas: D1=floor(0.24H+0.1),
 * L2=round(0.325L-0.025H-4.05), X=round(0.7L), Y=round(0.3H),
 * R=round(0.07L), D2=min(7,0.1H), CR=round(C/2),
 * A=min(floor(L/2), floor(W/2 + L-tier base 5.5/6.5/7.5/8.5)).
 * Earlier 50%/200% scale flap readings (L2 6.35/25, D6 6.3/18,
 * Y 13.5/54) conflict with this sweep and are superseded. */
export function flipTop158230FlapDefaults(Lraw: number, Wraw: number, Hraw: number, t: number) {
    const { L, W, H } = clampFlipTop158230Dims(Lraw, Wraw, Hraw);
    const tuckC = (L < 35 ? 10 : L < 55 ? 11 : L < 90 ? 13 : 15) + (t >= 1.5 ? 0.5 : 0);
    const dustBase = L < 35 ? 5.5 : L < 55 ? 6.5 : L < 90 ? 7.5 : 8.5;
    return {
        // Lid
        lidW2: W + Math.max(0, t - 0.5),           // 11.1; W2=W+(t-0.5) t>0.5 (Pacdora 2026-12-29)
        lidD1: Math.floor(0.24 * H + 0.1),         // 22; H60.72->14, H96->23, H200->48
        lidL2: Math.max(1, Math.round(0.325 * L - 0.025 * H - 4.05)), // 10; L30->3, L101.2->26, H200->7
        lidD6: Math.ceil((L - 0.6) / 6),           // 9; L30->5, L40->7, L80->14, L101.2->17
        // Window (T = side taper, degrees)
        windowX: Math.round(0.7 * L),              // 35; L30->21, L80->56, L101.2->71
        windowY: Math.round(0.3 * H),              // 27; H60.72->18, H96->29, H200->60
        windowT: 5,
        windowR: Math.max(1, Math.round(0.07 * L)), // 4; L30->2, L40->3, L80->6, L101.2->7
        // Lock slot (Tabs)
        tabD2: Math.min(7, Math.round(0.1 * H * 100) / 100), tabD3: 5, tabD4: 2.5, // D2 7; H60.72->6.07
        // Tuck (C steps +0.5 at t>=1.5: E-flute overall exact)
        tuckC,                                     // 11; L30->10, L60.6/80->13, L101.2->15
        tuckE: L < 35 ? 4 : L < 45 ? 5 : L < 70 ? 6 : 8, tuckCX: t, // E 6; L30->4, L40->5, L80->8
        tuckY1: t <= 0.5 ? 1.5 * t : Math.max(0.75, t + 0.1), tuckY2: t, // 0.75@0.5, ~t+0.1 flutes
        tuckCR1: t, tuckCR: Math.round(tuckC / 2), tuckCT: 0, // CR 6; L30->5, L60.6->7, L101.2->8
        // Dust
        dustA: Math.min(Math.floor(L / 2), Math.floor(W / 2 + dustBase)), // 12; W20->16, W30->21, W50.6->25, 80x30->22
        dustAX: (W >= 25 ? 3 : 2) + t, dustAS: (W >= 25 ? 3 : 2) + t, // 2.5@0.5 3@1 3.2@1.2 3.5@1.5; W>=25 base+1
        dustS: L >= 70 ? 6 : 4,                    // 4; L80/101.2->6
        dustNX: W >= 40 ? 3 : 2, dustNY: W >= 40 ? 3 : 2,
        dustAR: W >= 40 ? 7 : 1,
        dustAX1: t >= 0.8 ? t : (2 * t - 0.1) / 3, dustATT: W >= 25 ? 13 : 0, // AX1 0.1@0.2 0.3@0.5 =t flutes
        dustR: t <= 0.2 ? 0 : t <= 0.5 ? 0.65 * (t - 0.2) / 0.3 : t <= 1 ? 0.65 + 1.4 * (t - 0.5) : t <= 1.2 ? 1.35 + 0.5 * (t - 1) : 1.45 + (t - 1.2), // R 0@0.2 0.65@0.5 1.35/1.45/1.75 N/F/E, piecewise fitted
        // Easy-open tear
        easyX1: 6, easyX2: 6, easyOffset: (t + 0.5) / 2, // 6, 6, offset 0.5@0.5 1.0@E1.5
        bleed: 3,
    };
}
export type FlipTop158230FlapDefaults = ReturnType<typeof flipTop158230FlapDefaults>;

/** Flap Details groups/codes as inspected, for the editor wiring. */
export const FLIP_TOP_158230_FLAP_GROUPS = [
    { group: 'Lid', fields: [
        { code: 'W2', key: 'lidW2' }, { code: 'D1', key: 'lidD1' },
        { code: 'L2', key: 'lidL2' }, { code: 'D6', key: 'lidD6' }] },
    { group: 'Window', fields: [
        { code: 'X', key: 'windowX' }, { code: 'Y', key: 'windowY' },
        { code: 'T', key: 'windowT' }, { code: 'R', key: 'windowR' }] },
    { group: 'Tabs', fields: [
        { code: 'D2', key: 'tabD2' }, { code: 'D3', key: 'tabD3' },
        { code: 'D4', key: 'tabD4' }] },
    { group: 'Tuck', fields: [
        { code: 'C', key: 'tuckC' }, { code: 'E', key: 'tuckE' },
        { code: 'CX', key: 'tuckCX' }, { code: 'Y1', key: 'tuckY1' },
        { code: 'Y2', key: 'tuckY2' }, { code: 'CR1', key: 'tuckCR1' },
        { code: 'CR', key: 'tuckCR' }, { code: 'CT', key: 'tuckCT' }] },
    { group: 'Dust', fields: [
        { code: 'A', key: 'dustA' }, { code: 'AX', key: 'dustAX' },
        { code: 'AS', key: 'dustAS' }, { code: 'S', key: 'dustS' },
        { code: 'NX', key: 'dustNX' }, { code: 'NY', key: 'dustNY' },
        { code: 'AR', key: 'dustAR' }, { code: 'AX1', key: 'dustAX1' },
        { code: 'ATT', key: 'dustATT' }, { code: 'R', key: 'dustR' }] },
    { group: 'Easy open', fields: [
        { code: 'X1', key: 'easyX1' }, { code: 'X2', key: 'easyX2' },
        { code: 'offset', key: 'easyOffset' }] },
] as const;

const f = (v: number) => Math.round(v * 10000) / 10000;
const pt = (x: number, y: number): Pt => ({ x: f(x), y: f(y) });
type XY = [number, number];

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
    // Rounded extreme (tongue tip): extrema snapping in the offset
    // flattens the arc top into a short flat run at the sheet bound
    // (y=-bleed from x23.2 to 27.6 at default), but the DXF bleed
    // splines meet the bound only at the centre point. Collapse a
    // short flat run at a global extreme, with the contour curving
    // away on both sides, to its midpoint so smoothing rounds
    // through the exact extreme. Long straight edges (span > 7)
    // keep their flat run.
    {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const extremes: [number, number][] = [
            [1, Math.min(...ys)], [1, Math.max(...ys)],
            [0, Math.min(...xs)], [0, Math.max(...xs)]];
        for (const [axis, val] of extremes) {
            const n = pts.length;
            const at = pts.map((p) => Math.abs(p[axis] - val) < 0.01);
            if (!at.some(Boolean) || at.every(Boolean)) continue;
            let s = at.findIndex((v, i) => v && !at[(i - 1 + n) % n]);
            if (s < 0) continue;
            let e = s;
            while (at[(e + 1) % n] && e - s < n) e++;
            const run = Array.from({ length: e - s + 1 }, (_, k) => pts[(s + k) % n]);
            const span = vlen(sub(run[run.length - 1], run[0]));
            const before = pts[(s - 1 + n) % n], after = pts[(e + 1) % n];
            const away = (p: XY) => Math.abs(p[axis] - val) > 0.15;
            if (run.length < 2 || span < 1.5 || span > 7 || !away(before) || !away(after)) continue;
            const mid = mul(add(run[0], run[run.length - 1]), 0.5);
            const rebuilt: XY[] = [];
            for (let k = 0; k < n; k++) {
                const idx = (s + k) % n;
                if (k === 0) rebuilt.push(mid);
                else if (k > e - s) rebuilt.push(pts[idx]);
            }
            pts = rebuilt;
        }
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
        // Split where a straight run meets a curve (e.g. the vertical
        // bleed beside the dust flap, x=62.4 from y164.4 to y160 at
        // paper bleed 3): fitting one arc through corner arc + straight
        // run bows the bleed inwards and it looks broken at the notch.
        // A turn of ~18deg+ next to a 3mm+ segment is such a junction;
        // genuine arc chains turn gradually over short chords.
        for (let i = 1; i < chain.length - 1; i++) {
            const v1 = sub(chain[i], chain[i - 1]), v2 = sub(chain[i + 1], chain[i]);
            const turn = Math.atan2(cross(v1, v2), dot(v1, v2));
            const long = vlen(v1) >= vlen(v2) ? v1 : v2;
            const axisAligned = Math.abs(long[0]) < 0.05 * vlen(long)
                || Math.abs(long[1]) < 0.05 * vlen(long);
            if (Math.abs(turn) >= 0.32 && vlen(long) >= 3 && axisAligned) {
                emitChain(chainIdx.slice(0, i + 1), prevDir, unit(v1));
                emitChain(chainIdx.slice(i), unit(v2), nextDir);
                return;
            }
        }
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

// --- True-offset bleed (parallel offset of the outer contour) -------------
// Signed-distance field + marching squares, as in hanging-102052: a
// vertex-miter offset collapses in slits narrower than 2x bleed (the
// 2.5mm slit between the dust flap's left edge x=L+AX and the main /
// tuck right edge x=L..L-CX at default) — its offset branches cross,
// loop-trimming keeps a stray miter point east of the dust flap and
// bridges back with a long diagonal across the slit mouth, where the
// DXF bleed bridges straight at dust-bottom + bleed. The distance
// field contour stays parallel to the cut, bridges narrow slits at
// bleed distance, never self-intersects or crosses the cut.
function offsetBleedPath(contour: XY[], contourStraight: boolean[], B: number, width: number, height: number): string {
    // Drop near-duplicate sample points; an edge is a true straight cut
    // segment when it is long (arc samples are short chords).
    const cut: XY[] = [];
    const cutEdgeStraight: boolean[] = [];
    contour.forEach((p, i) => {
        if (!cut.length || Math.hypot(p[0] - cut[cut.length - 1][0],
            p[1] - cut[cut.length - 1][1]) > 0.01) {
            if (cut.length) cutEdgeStraight.push(contourStraight[i - 1] ?? false);
            cut.push(p);
        }
    });
    if (cut.length > 1 && Math.hypot(cut[cut.length - 1][0] - cut[0][0],
        cut[cut.length - 1][1] - cut[0][1]) <= 0.01) cut.pop();
    while (cutEdgeStraight.length < cut.length) cutEdgeStraight.push(false);
    const cutStraight = cut.map((a, e) => {
        const c = cut[(e + 1) % cut.length];
        return Math.hypot(c[0] - a[0], c[1] - a[1]) >= 3;
    });
    const cell = 0.4;
    const x0 = -B - cell / 2, y0 = -B - cell / 2;
    const nx = Math.ceil((width + 2 * B + 2 * cell) / cell) + 1;
    const ny = Math.ceil((height + 2 * B + 2 * cell) / cell) + 1;
    const dist = new Float32Array(nx * ny).fill(1e6);
    // Stamp distance-to-segment around every cut edge (only the band
    // within bleed+2 cells of the cut can contain the offset contour).
    const reach = B + 2 * cell;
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
            const k = iy * nx + ix;
            signed[k] = h % 2 === 1 ? -dist[k] : dist[k];
        }
    }
    // Marching squares at level B. Crossings are identified by grid
    // edge (not coordinates) so nearby parallel branches at slit
    // mouths never merge into shortcut diagonals.
    const nodes: XY[] = [];
    const nodeCache = new Map<string, number>();
    const crossing = (kind: string, ix: number, iy: number,
        p: XY, q: XY, vp: number, vq: number): number => {
        const k = `${kind}${ix},${iy}`;
        let id = nodeCache.get(k);
        if (id === undefined) {
            const t = (B - vp) / (vq - vp);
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
            if ((v00 < B) !== (v10 < B)) ids.push(crossing('h', ix, iy, [px, py], [px + cell, py], v00, v10));
            if ((v10 < B) !== (v11 < B)) ids.push(crossing('v', ix + 1, iy, [px + cell, py], [px + cell, py + cell], v10, v11));
            if ((v01 < B) !== (v11 < B)) ids.push(crossing('h', ix, iy + 1, [px, py + cell], [px + cell, py + cell], v01, v11));
            if ((v00 < B) !== (v01 < B)) ids.push(crossing('v', ix, iy, [px, py], [px, py + cell], v00, v01));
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
            // At saddle nodes (slit mouths) several segments meet; take
            // the sharpest right turn so the loop follows the outer
            // boundary instead of shortcutting across the slit.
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
    // projection interior, distance ~B) perpendicularly onto that
    // edge's exact offset line; along-track position is kept. Vertices
    // governed by a corner or a curve keep their field position, so
    // true corners/arcs are preserved. Then snap extrema to exact
    // sheet bounds +/- bleed and simplify with Douglas-Peucker;
    // snapped runs are exactly collinear, so simplification leaves
    // single straight segments (e.g. the straight bridge across the
    // dust slit mouth at dust-bottom + B).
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
        if (Math.abs(bestD - B) > 0.4) return p;
        let snap: XY | undefined;
        let snapScore = Infinity;
        for (let e = 0; e < cut.length; e++) {
            if (!cutStraight[e]) continue;
            const a = cut[e], c = cut[(e + 1) % cut.length];
            const dx = c[0] - a[0], dy = c[1] - a[1];
            const len = Math.hypot(dx, dy);
            const ux = dx / len, uy = dy / len;
            const along = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
            const clamped = Math.max(0, Math.min(len, along));
            const dSeg = Math.hypot(p[0] - a[0] - clamped * ux, p[1] - a[1] - clamped * uy);
            if (dSeg > bestD + 0.05) continue;
            const perpSigned = ux * (p[1] - a[1]) - uy * (p[0] - a[0]);
            const perp = Math.abs(perpSigned);
            const interior = along >= 0.2 && along <= len - 0.2;
            if (!interior && (along < -1 || along > len + 1 || Math.abs(perp - B) > 0.06)) continue;
            const score = Math.abs(perp - B);
            if (score < snapScore) {
                snapScore = score;
                const side = Math.sign(perpSigned) || 1;
                snap = [a[0] + along * ux - side * B * uy, a[1] + along * uy + side * B * ux];
            }
        }
        return snap ?? p;
    });
    const snapped = straightened.map((p): XY => [
        Math.abs(p[0] + B) < 0.6 * cell ? -B
            : Math.abs(p[0] - width - B) < 0.6 * cell ? width + B : p[0],
        Math.abs(p[1] + B) < 0.6 * cell ? -B
            : Math.abs(p[1] - height - B) < 0.6 * cell ? height + B : p[1],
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
    ].filter((q, j, arr) => j === 0 ||
        Math.hypot(q[0] - arr[j - 1][0], q[1] - arr[j - 1][1]) > 0.01);
    // Sharpen convex corners: the field contour rounds a convex cut
    // corner with a radius-B arc, but the DXF bleed joins the two
    // straight offset lines at their miter intersection (each rounded
    // 90-degree corner loses ~1.3mm of bleed length at B=3). Where a
    // short chain of small segments turning one way sits between two
    // long straight runs and the runs' offset lines meet near a convex
    // cut vertex joining two straight edges, replace the chain with
    // that intersection. True arc corners (window fillet, dust/tuck
    // radii) have longer chains and their nearest cut feature is an
    // arc, so they keep their rounded bleed.
    const areaSign = Math.sign(clean.reduce((sum, q, k) =>
        sum + q[0] * clean[(k + 1) % clean.length][1]
        - clean[(k + 1) % clean.length][0] * q[1], 0)) || 1;
    let pts = clean;
    for (let guard = 0; guard < 64; guard++) {
        const n = pts.length;
        let replaced = false;
        for (let i = 0; i < n && !replaced; i++) {
            const prev = pts[(i - 1 + n) % n], start = pts[i];
            const prevLen = Math.hypot(start[0] - prev[0], start[1] - prev[1]);
            if (prevLen < 4) continue;
            // Chain of short segments from i to j, then a long run.
            let j = i, chainLen = 0, turn = 0, ok = true;
            let dirPrev = Math.atan2(start[1] - prev[1], start[0] - prev[0]);
            while (true) {
                const a = pts[j % n], b = pts[(j + 1) % n];
                const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
                if (len >= 4 && j > i) break;
                if (len >= 2.5 || j - i > 12) { ok = false; break; }
                const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
                let d = dir - dirPrev;
                while (d > Math.PI) d -= 2 * Math.PI;
                while (d < -Math.PI) d += 2 * Math.PI;
                if (d * areaSign < -0.02) { ok = false; break; }
                turn += d; dirPrev = dir; chainLen += len; j++;
                if (chainLen > 2.2 * B) { ok = false; break; }
            }
            if (!ok || j === i) continue;
            const end = pts[j % n], next = pts[(j + 1) % n];
            const nextLen = Math.hypot(next[0] - end[0], next[1] - end[1]);
            if (nextLen < 4 || Math.abs(turn) < 0.35 || Math.abs(turn) > 2.8) continue;
            // Intersect line(prev,start) with line(end,next).
            const d1: XY = [start[0] - prev[0], start[1] - prev[1]];
            const d2: XY = [next[0] - end[0], next[1] - end[1]];
            const den = d1[0] * d2[1] - d1[1] * d2[0];
            if (Math.abs(den) < 1e-9) continue;
            const u = ((end[0] - prev[0]) * d2[1] - (end[1] - prev[1]) * d2[0]) / den;
            const miter: XY = [prev[0] + u * d1[0], prev[1] + u * d1[1]];
            const mid = pts[Math.floor((i + j) / 2) % n];
            if (Math.hypot(miter[0] - mid[0], miter[1] - mid[1]) > B) continue;
            // Nearest cut feature must be a vertex joining two straight
            // edges (a true corner), at miter distance from the cut.
            let nearD = Infinity, nearPt: XY = cut[0];
            for (let e = 0; e < cut.length; e++) {
                const a = cut[e], c = cut[(e + 1) % cut.length];
                const dx = c[0] - a[0], dy = c[1] - a[1];
                const len2 = dx * dx + dy * dy;
                let t = len2 ? ((miter[0] - a[0]) * dx + (miter[1] - a[1]) * dy) / len2 : 0;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                const q: XY = [a[0] + t * dx, a[1] + t * dy];
                const d = Math.hypot(miter[0] - q[0], miter[1] - q[1]);
                if (d < nearD) { nearD = d; nearPt = q; }
            }
            if (nearD < B + 0.2 || nearD > 2 * B) continue;
            const vi = cut.findIndex((q) =>
                Math.hypot(q[0] - nearPt[0], q[1] - nearPt[1]) < 0.3);
            if (vi < 0) continue;
            const ePrev = (vi - 1 + cut.length) % cut.length;
            if (!cutStraight[ePrev] || !cutStraight[vi]) continue;
            if (j >= n) {
                // Chain wraps past index 0: rotate so it does not, retry.
                const r = (i - 1 + n) % n;
                pts = [...pts.slice(r), ...pts.slice(0, r)];
                replaced = true;
                break;
            }
            const rebuilt: XY[] = [];
            for (let k = 0; k < n; k++) {
                if (k === i) rebuilt.push(miter);
                else if (k < i || k >= j) rebuilt.push(pts[k]);
            }
            if (rebuilt.length < 3 || rebuilt.length >= n) continue;
            pts = rebuilt;
            replaced = true;
        }
        if (!replaced) break;
    }
    // Insert exact offset-line intersections (miters) at cut vertices
    // joining two straight edges where the field contour cut the corner
    // (e.g. the 0.5mm liner step, whose DXF bleed steps at x=liner+B,
    // and the dust diagonal/vertical corners). A miter is only inserted
    // when it lies at least B from the whole cut (so slit-mouth miters
    // inside a narrow slit are rejected) and the bleed already passes
    // near it; inserted runs are re-checked against the cut.
    {
        const cutArea = cut.reduce((sum, q, k) =>
            sum + q[0] * cut[(k + 1) % cut.length][1]
            - cut[(k + 1) % cut.length][0] * q[1], 0);
        const outSign = cutArea > 0 ? 1 : -1;
        const distToCut = (p: XY): number => {
            let best = Infinity;
            for (let e = 0; e < cut.length; e++) {
                const a = cut[e], c = cut[(e + 1) % cut.length];
                const dx = c[0] - a[0], dy = c[1] - a[1];
                const len2 = dx * dx + dy * dy;
                let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                best = Math.min(best,
                    Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
            }
            return best;
        };
        const inserts = new Map<number, { proj: number; miter: XY }[]>();
        const replacements = new Map<number, { proj: number; miter: XY }[]>();
        for (let i = 0; i < cut.length; i++) {
            const ePrev = (i - 1 + cut.length) % cut.length;
            if (!cutEdgeStraight[ePrev] || !cutEdgeStraight[i]) continue;
            const v = cut[i];
            const a = cut[ePrev], c = cut[(i + 1) % cut.length];
            const d1: XY = [v[0] - a[0], v[1] - a[1]];
            const d2: XY = [c[0] - v[0], c[1] - v[1]];
            const l1 = Math.hypot(d1[0], d1[1]), l2 = Math.hypot(d2[0], d2[1]);
            if (!l1 || !l2) continue;
            const u1: XY = [d1[0] / l1, d1[1] / l1], u2: XY = [d2[0] / l2, d2[1] / l2];
            const cross = u1[0] * u2[1] - u1[1] * u2[0];
            if (Math.abs(cross) < 0.05) continue;
            const n1: XY = [outSign * u1[1], -outSign * u1[0]];
            const n2: XY = [outSign * u2[1], -outSign * u2[0]];
            const p1: XY = [v[0] + n1[0] * B, v[1] + n1[1] * B];
            const p2: XY = [v[0] + n2[0] * B, v[1] + n2[1] * B];
            const den = u1[0] * u2[1] - u1[1] * u2[0];
            const s = ((p2[0] - p1[0]) * u2[1] - (p2[1] - p1[1]) * u2[0]) / den;
            const miter: XY = [p1[0] + s * u1[0], p1[1] + s * u1[1]];
            if (Math.hypot(miter[0] - v[0], miter[1] - v[1]) > 2.5 * B) continue;
            if (distToCut(miter) < B - 0.05) continue;
            if (pts.some((q) => Math.hypot(q[0] - miter[0], q[1] - miter[1]) < 0.06)) continue;
            let bestSeg = -1, bestD = Infinity, bestProj = 0;
            for (let e = 0; e < pts.length; e++) {
                const q1 = pts[e], q2 = pts[(e + 1) % pts.length];
                const dx = q2[0] - q1[0], dy = q2[1] - q1[1];
                const len2 = dx * dx + dy * dy;
                let t = len2 ? ((miter[0] - q1[0]) * dx + (miter[1] - q1[1]) * dy) / len2 : 0;
                const tc = t < 0 ? 0 : t > 1 ? 1 : t;
                const d = Math.hypot(miter[0] - q1[0] - tc * dx, miter[1] - q1[1] - tc * dy);
                if (d < bestD) { bestD = d; bestSeg = e; bestProj = t; }
            }
            const segLen = bestSeg >= 0 ? Math.hypot(
                pts[(bestSeg + 1) % pts.length][0] - pts[bestSeg][0],
                pts[(bestSeg + 1) % pts.length][1] - pts[bestSeg][1]) : 0;
            if (bestSeg < 0 || bestD > 1.6 || bestProj < -0.2 || bestProj > 1.2) continue;
            // A miter near the end of a long run replaces that run's
            // end vertex (the field contour's diagonal shortcut across
            // a short step, e.g. the liner step) instead of spiking
            // out of the long run and back.
            if (segLen > 8) {
                if (bestProj < 0.8) continue;
                const vi = (bestSeg + 1) % pts.length;
                const list = replacements.get(vi) ?? [];
                list.push({ proj: bestD, miter });
                replacements.set(vi, list);
                continue;
            }
            const list = inserts.get(bestSeg) ?? [];
            list.push({ proj: bestProj, miter });
            inserts.set(bestSeg, list);
        }
        if (inserts.size || replacements.size) {
            const rebuilt: XY[] = [];
            for (let e = 0; e < pts.length; e++) {
                const repl = (replacements.get(e) ?? []).sort((x, y) => x.proj - y.proj);
                if (repl.length) {
                    for (const { miter } of repl) rebuilt.push(miter);
                } else rebuilt.push(pts[e]);
                const list = (inserts.get(e) ?? []).sort((x, y) => x.proj - y.proj);
                for (const { miter } of list) {
                    // Reject if the run into this miter would come
                    // materially inside bleed distance of the cut.
                    const prev = rebuilt[rebuilt.length - 1];
                    let ok = true;
                    for (let k = 1; k < 8 && ok; k++) {
                        const q: XY = [prev[0] + (miter[0] - prev[0]) * k / 8,
                            prev[1] + (miter[1] - prev[1]) * k / 8];
                        if (distToCut(q) < B - 0.25) ok = false;
                    }
                    if (ok) rebuilt.push(miter);
                }
            }
            pts = rebuilt;
        }
    }
    // Prune SDF arc points at concave step corners: the field contour
    // arcs around the step vertex (distance B to the vertex), but the
    // Pacdora bleed joins the two straight offset lines at their miter
    // (inserted above), so those arc points dip inside the miter corner
    // and the bleed looks broken/wavy at the step (e.g. front/liner
    // step at flute bleed 5). A point is dropped only when the chord
    // replacing it stays at bleed distance from the whole cut, so true
    // convex-corner arcs (whose chords would cut inside B) are kept.
    {
        const distPt = (q: XY): number => {
            let best = Infinity;
            for (let e = 0; e < cut.length; e++) {
                const a = cut[e], c = cut[(e + 1) % cut.length];
                const dx = c[0] - a[0], dy = c[1] - a[1];
                const len2 = dx * dx + dy * dy;
                let t = len2 ? ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / len2 : 0;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                best = Math.min(best, Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy));
            }
            return best;
        };
        for (let guard = 0; guard < 64 && pts.length > 3; guard++) {
            let dropped = false;
            for (let i = 0; i < pts.length; i++) {
                const prev = pts[(i - 1 + pts.length) % pts.length];
                const next = pts[(i + 1) % pts.length];
                const chordLen = Math.hypot(next[0] - prev[0], next[1] - prev[1]);
                if (chordLen > 2.5 * B) continue;
                // Only axis-aligned chords (step offset lines); true
                // diagonal/curved bleed keeps its arc points.
                if (Math.abs(next[0] - prev[0]) > 0.3 * chordLen
                    && Math.abs(next[1] - prev[1]) > 0.3 * chordLen) continue;
                const dx = next[0] - prev[0], dy = next[1] - prev[1];
                const dev = Math.abs(dx * (pts[i][1] - prev[1]) - dy * (pts[i][0] - prev[0])) / (chordLen || 1);
                if (dev < 0.04) continue;
                // Keep sharp miter/step corners themselves.
                const v1: XY = [pts[i][0] - prev[0], pts[i][1] - prev[1]];
                const v2: XY = [next[0] - pts[i][0], next[1] - pts[i][1]];
                const turn = Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]);
                const axis = (v: XY) => Math.abs(v[0]) < 0.05 * Math.hypot(v[0], v[1])
                    || Math.abs(v[1]) < 0.05 * Math.hypot(v[0], v[1]);
                if (Math.abs(turn) > 0.6 && (axis(v1) || axis(v2))) continue;
                let ok = true;
                for (let k = 0; k <= 8 && ok; k++) {
                    const q: XY = [prev[0] + dx * k / 8, prev[1] + dy * k / 8];
                    if (distPt(q) < B - 0.04) ok = false;
                }
                if (!ok) continue;
                pts.splice(i, 1);
                dropped = true;
                break;
            }
            if (!dropped) break;
        }
    }
    return smoothBleedPath(pts);
}

// Outer-contour builder: exact line/arc segments for the cut path, plus a
// sampled polyline of the same contour for the bleed offset.
interface Seg { to: XY; arc?: { c: XY; r: number; sweep: 0 | 1 }; bleedSkip?: boolean }
function contourPath(start: XY, segs: Seg[]): { d: string; sample: XY[]; sampleStraight: boolean[] } {
    let d = `M${f(start[0])} ${f(start[1])}`;
    const sample: XY[] = [start];
    const sampleStraight: boolean[] = [];
    let cur = start;
    for (const s of segs) {
        if (s.arc) {
            const { c, r, sweep } = s.arc;
            d += `A${f(r)} ${f(r)} 0 0 ${sweep} ${f(s.to[0])} ${f(s.to[1])}`;
            const a0 = Math.atan2(cur[1] - c[1], cur[0] - c[0]);
            let a1 = Math.atan2(s.to[1] - c[1], s.to[0] - c[0]);
            if (sweep === 1) { while (a1 <= a0) a1 += 2 * Math.PI; }
            else { while (a1 >= a0) a1 -= 2 * Math.PI; }
            const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 36)));
            for (let k = 1; k <= n; k++) {
                const a = a0 + (a1 - a0) * k / n;
                sampleStraight.push(false);
                sample.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
            }
        } else {
            d += `L${f(s.to[0])} ${f(s.to[1])}`;
            if (!s.bleedSkip) { sampleStraight.push(true); sample.push(s.to); }
        }
        cur = s.to;
    }
    if (sample.length > 1 &&
        Math.hypot(sample[sample.length - 1][0] - start[0],
            sample[sample.length - 1][1] - start[1]) < 1e-9) { sample.pop(); sampleStraight.pop(); }
    return { d: d + 'Z', sample, sampleStraight };
}

export function generateFlipTop158230(params: BoxParams): DielineResult {
    // Params may be inches (flapSizes are in the box's unit too);
    // all geometry below is mm, so convert at entry. windowT is a
    // taper angle in degrees, not a length — never scale it.
    const toMm = (v: number) => (params.unit === 'in' ? Math.round(v * 25.4 * 10000) / 10000 : v);
    const t = toMm(params.thickness);
    const { L, W, H } = clampFlipTop158230Dims(
        toMm(params.length), toMm(params.width), toMm(params.depth));
    const dflt = flipTop158230FlapDefaults(L, W, H, t);
    const saved = params.flapSizes?.standard ? {} : (params.flapSizes ?? {});
    const pick = <K extends keyof FlipTop158230FlapDefaults>(k: K): number =>
        typeof saved[k] === 'number'
            ? (k === 'windowT' ? saved[k] as number : toMm(saved[k] as number))
            : dflt[k];
    // Bleed 3 paper/art, 5 corrugated. Stock identity is authoritative
    // (custom white t0.8 stays 3); without it, t>0.8 reads corrugated.
    // A saved bleed of 3 is the paper default, so it upgrades to 5 on
    // corrugated; any other saved value is an explicit edit and wins.
    const stock = params.measuredEditorStock ?? '';
    const corrugated = stock ? stock.startsWith('corrugated') : t > 0.8;
    // Tolerance: an inch-stored 3mm bleed (0.1181in) converts back
    // to 2.9997, not exactly 3.
    const bleed = corrugated && Math.abs(pick('bleed') - 3) < 0.01 ? 5 : pick('bleed'), B = bleed;

    const W2 = pick('lidW2'), D1 = pick('lidD1'), L2 = pick('lidL2');
    const D6 = Math.min(pick('lidD6'), L / Math.sqrt(3) - 0.01);
    const winX = Math.min(pick('windowX'), L - 1), winY = pick('windowY'),
        winT = pick('windowT'), winR = Math.max(0.01, pick('windowR'));
    const D2 = pick('tabD2'), D3 = pick('tabD3'), D4 = pick('tabD4');
    const C = pick('tuckC'), E = pick('tuckE'), CX = pick('tuckCX'),
        Y1 = pick('tuckY1'), Y2 = pick('tuckY2'), CR1 = Math.max(0.01, pick('tuckCR1')),
        CR = Math.max(0.01, Math.min(pick('tuckCR'), C, (L - 2 * CX) / 2)),
        CT = pick('tuckCT');
    const A = pick('dustA'), AX = pick('dustAX'), AS = pick('dustAS'),
        S = pick('dustS'), NX = pick('dustNX'), NY = pick('dustNY'),
        AR = Math.max(0.01, pick('dustAR')), AX1 = pick('dustAX1'),
        ATT = pick('dustATT'), dustR = Math.max(0.01, pick('dustR'));
    const X1 = pick('easyX1'), X2 = pick('easyX2'), easyOff = pick('easyOffset');

    // Panel x-landmarks: main | side | front | side(W-a) | liner(L-t).
    const a = flipTop158230SideDeduction(t);
    const x0 = 0, x1 = L, x2 = L + W, x3 = 2 * L + W, x4 = 2 * L + 2 * W - a;
    const width = 3 * L + 2 * W - a - t; // exact 173 at default + swept rows
    const x5 = width;
    // Vertical landmarks.
    const tongueFoldY = D6 / 2 + Math.sqrt(Math.max(0, (L / 2) ** 2 - 3 * D6 ** 2 / 4));
    const lidFoldY = tongueFoldY + D1;
    const bodyTopY = lidFoldY + W2;
    const bodyBotY = bodyTopY + H;
    const sideTopY = bodyTopY + t, frontBotY = bodyBotY - t;
    const linerTopY = bodyTopY + 2 * t, linerBotY = bodyBotY - 2 * t;
    const tuckFoldY = bodyBotY +
        Math.max(1, W - flipTop158230BottomAllowance(t));
    const height = tuckFoldY + C; // exact 174.6195 at default
    const slitY = tuckFoldY + Y1;
    const flapSideY = slitY - CR1; // bottom-flap side edge bottom
    const dustBotY = frontBotY + A;
    // Dust-2 trapezoid (ATT regime, W>=25 by default; ATT=0 at the DXF
    // default, so the default outline is unchanged). Pacdora zoom
    // inspection 2026-12-29: at W30 both dust flaps are mirrored
    // trapezoids with top insets AX/AS (3.5/3.5), A=21, a long inner
    // diagonal and a shorter flat bottom — not the old ATT inset
    // (outer edge pulled in by AX-t+ATT=16, bottom flat only 10.2).
    // So dust-2 mirrors dust-1's outer edge (inset AX, diagonal from
    // the fold corner, vertical side) and its inner edge is one long
    // diagonal from the top inset point (x3+AX, frontBot+AS) down to
    // the bottom flat, whose inner inset A-S-4 is fitted to the swept
    // cut lengths (W30/W50.6/80x30 residuals +4.86/+3.94/+3.56 ->
    // ~+0.4/+0.2/-0.4; the +0.31 baseline is the DXF-vs-Info cut
    // difference at default). The fold crease itself is unchanged
    // (crease length exact on every swept row), as on dust-1, whose
    // crease also starts inside its outer diagonal's top point.
    const dust2Trap = ATT > 0;
    const dust2BotInset = Math.min(
        Math.max(A - S - 4, AX + 1), Math.max(AX + 1, W - a - AX - 1));

    // Tongue points.
    const diagY = tongueFoldY - L * Math.sqrt(3) / 4;
    const qL: XY = [L / 4, diagY], qR: XY = [3 * L / 4, diagY];
    const pL: XY = [L / 2 - D6 * Math.cos(Math.PI / 6), D6 / 2];
    const pR: XY = [L / 2 + D6 * Math.cos(Math.PI / 6), D6 / 2];

    // Window notch (front panel): virtual top corners at cx +/- X/2 on the
    // top edge, sides tapered winT degrees inward, fillets winR.
    const cxF = (x2 + x3) / 2;
    const th = winT * Math.PI / 180, sinT = Math.sin(th), cosT = Math.cos(th);
    const vxL = cxF - winX / 2, vxR = cxF + winX / 2;
    const winBotY = sideTopY + winY;
    const topOff = winR * (1 - sinT) / cosT;
    const wTopCL: XY = [vxL - topOff, sideTopY + winR];
    const wTopCR: XY = [vxR + topOff, sideTopY + winR];
    const wBotCL: XY = [vxL + (winR + sinT * (winY - winR)) / cosT, winBotY - winR];
    const wBotCR: XY = [vxR - (winR + sinT * (winY - winR)) / cosT, winBotY - winR];
    const foot = (c: XY, sgn: number): XY =>
        [c[0] + sgn * winR * cosT, c[1] - sgn * winR * sinT];
    // Left slope feet use sgn +1 from top centre, -1 from bottom centre.
    const wFootTL = foot(wTopCL, 1), wFootBL = foot(wBotCL, -1);
    const wFootBR: XY = [wBotCR[0] + winR * cosT, wBotCR[1] + winR * sinT];
    const wFootTR: XY = [wTopCR[0] - winR * cosT, wTopCR[1] - winR * sinT];

    // Dust root tangent (side 1): line from P tangent to R circle.
    const dustP: XY = [x1 + AX, frontBotY + AS];
    const rootC: XY = [x1 + dustR, bodyBotY];
    const dv: XY = [dustP[0] - rootC[0], dustP[1] - rootC[1]];
    const dd = Math.max(Math.hypot(dv[0], dv[1]), dustR + 0.01);
    const ua = dustR * dustR / dd, uh = dustR * Math.sqrt(dd * dd - dustR * dustR) / dd;
    const u: XY = [dv[0] / dd, dv[1] / dd];
    const tangentPt: XY = [rootC[0] + ua * u[0] + uh * u[1],
        rootC[1] + ua * u[1] - uh * u[0]];
    const dustFoldX1 = dustP[0] + (tangentPt[0] - dustP[0]) *
        (frontBotY - dustP[1]) / (tangentPt[1] - dustP[1]); // ATT is not a fold shift: W30 row crease/cut exact without it

    const segs: Seg[] = [
        { to: qL },
        { to: pL, arc: { c: [L / 2, tongueFoldY], r: L / 2, sweep: 1 } },
        { to: pR, arc: { c: [L / 2, D6], r: D6, sweep: 1 } },
        { to: qR, arc: { c: [L / 2, tongueFoldY], r: L / 2, sweep: 1 } },
        { to: [x1, tongueFoldY] },
        { to: [x1, sideTopY] },
        { to: [wTopCL[0], sideTopY] },
        { to: wFootTL, arc: { c: wTopCL, r: winR, sweep: 1 } },
        { to: wFootBL },
        { to: [wBotCL[0], winBotY], arc: { c: wBotCL, r: winR, sweep: 0 } },
        { to: [wBotCR[0], winBotY] },
        { to: wFootBR, arc: { c: wBotCR, r: winR, sweep: 0 } },
        { to: wFootTR },
        { to: [wTopCR[0], sideTopY], arc: { c: wTopCR, r: winR, sweep: 1 } },
        { to: [x4, sideTopY] },
        { to: [x4, linerTopY] },
        { to: [x5, linerTopY] },
        { to: [x5, linerBotY] },
        { to: [x4, linerBotY] },
        { to: [x4, frontBotY] },
        // Dust flap, side 2. ATT regime: mirrored trapezoid (see
        // dust2Trap above). Otherwise the DXF shape: outer diagonal
        // inset AX-t, inner notch NX/NY with AR corner arc.
        ...(dust2Trap ? [
            { to: [x4 - AX, frontBotY + AS] },
            { to: [x4 - AX, dustBotY] },
            { to: [x3 + dust2BotInset, dustBotY] },
            { to: [x3 + AX, frontBotY + AS] },
            { to: [x3 + AX, frontBotY] },
        ] as Seg[] : [
            { to: [x4 - (AX - t) - ATT, frontBotY + AS] },
            { to: [x4 - (AX - t) - ATT, dustBotY] },
            { to: [x3 + AX1 + NX + AR, dustBotY] },
            { to: [x3 + AX1 + NX, dustBotY - AR],
                arc: { c: [x3 + AX1 + NX + AR, dustBotY - AR], r: AR, sweep: 1 } },
            { to: [x3 + AX1 + NX, frontBotY + S + NY] },
            { to: [x3 + AX1, frontBotY + S] },
            { to: [x3 + AX1, frontBotY] },
        ] as Seg[]),
        { to: [x2 - AX1, frontBotY] },
        // Dust flap, side 1.
        { to: [x2 - AX1, frontBotY + S] },
        { to: [x2 - AX1 - NX, frontBotY + S + NY] },
        { to: [x2 - AX1 - NX, dustBotY - AR] },
        { to: [x2 - AX1 - NX - AR, dustBotY],
            arc: { c: [x2 - AX1 - NX - AR, dustBotY - AR], r: AR, sweep: 1 } },
        { to: [x1 + AX, dustBotY] },
        { to: dustP },
        // DXF cut runs up the diagonal to the fold line, then back along
        // the same line to the tangent point (a narrow spike).
        { to: [dustFoldX1, frontBotY], bleedSkip: true },
        { to: tangentPt },
        { to: [x1, bodyBotY], arc: { c: rootC, r: dustR, sweep: 0 } },
        // Bottom flap + tuck (CT tapers the tuck sides).
        { to: [x1, flapSideY] },
        { to: [x1 - CX, slitY], arc: { c: [x1 - CX, flapSideY], r: CR1, sweep: 1 } },
        { to: [x1 - CX - CT, height - CR] },
        { to: [x1 - CX - CR, height], arc: { c: [x1 - CX - CR, height - CR], r: CR, sweep: 1 } },
        { to: [CX + CR, height] },
        { to: [CX + CT, height - CR], arc: { c: [CX + CR, height - CR], r: CR, sweep: 1 } },
        { to: [CX, slitY] },
        { to: [x0, flapSideY], arc: { c: [CX, flapSideY], r: CR1, sweep: 1 } },
        { to: [x0, tongueFoldY] },
    ];
    const outer = contourPath([x0, tongueFoldY], segs);

    // Lock slot below the window.
    const slotTopY = winBotY + D2;
    const slotOuterY = slotTopY + D3;
    const slotChordY = slotOuterY - D4;
    const sag = Math.max(0.01, D3 - D4);
    const slotR = ((L2 / 2) ** 2 + sag ** 2) / (2 * sag);
    const slot =
        `M${f(cxF - 1.5 * L2)} ${f(slotOuterY)}L${f(cxF - L2 / 2)} ${f(slotChordY)}` +
        `A${f(slotR)} ${f(slotR)} 0 0 1 ${f(cxF + L2 / 2)} ${f(slotChordY)}` +
        `L${f(cxF + 1.5 * L2)} ${f(slotOuterY)}`;

    // Tuck slits with ticks at x=E and x=L-E.
    const tuckSlit = (sgn: number) => {
        const edgeX = sgn < 0 ? CX : L - CX;
        const tickX = sgn < 0 ? E : L - E;
        const arcEndX = tickX + sgn * CR1;
        return `M${f(edgeX)} ${f(slitY)}L${f(arcEndX)} ${f(slitY)}` +
            `A${f(CR1)} ${f(CR1)} 0 0 ${sgn < 0 ? 0 : 1} ${f(tickX)} ${f(slitY - CR1)}` +
            `L${f(tickX)} ${f(tuckFoldY - Y2)}`;
    };

    // Easy-open perforations centred on the front/liner panel height.
    const perfH = frontBotY - sideTopY;
    let perfN = 1;
    while ((perfN + 2) * X1 + (perfN + 1) * X2 <= perfH) perfN += 2; // max odd count fitting panel: H60.72->5, H200->17 (cut exact)
    const perfSpan = perfN * X1 + (perfN - 1) * X2;
    const perfStart = sideTopY + (perfH - perfSpan) / 2 + (easyOff - t);
    let perf = '';
    for (const px of [x2, x4])
        for (let k = 0; k < perfN; k++) {
            const y = perfStart + k * (X1 + X2);
            perf += `M${f(px)} ${f(y)}L${f(px)} ${f(y + X1)}`;
        }

    const cutPath = outer.d + slot + tuckSlit(-1) + tuckSlit(1) + perf;

    // Creases: exactly the 11 DXF fold lines.
    const line = (a: XY, b: XY) => `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`;
    const creases = [
        line([x0, bodyTopY], [x1, bodyTopY]),
        line([x1, sideTopY], [x1, bodyBotY]),
        line([x0, bodyBotY], [x1, bodyBotY]),
        line([x0, lidFoldY], [x1, lidFoldY]),
        line([x0, tongueFoldY], [x1, tongueFoldY]),
        line([E, tuckFoldY], [L - E, tuckFoldY]),
        line([x2, sideTopY], [x2, frontBotY]),
        line([dustFoldX1, frontBotY], [x2 - AX1, frontBotY]),
        line([x3, sideTopY], [x3, frontBotY]),
        line([x4, linerTopY], [x4, linerBotY]),
        line([x3 + AX1, frontBotY], [x4, frontBotY]),
    ];

    const bleedPath = offsetBleedPath(outer.sample, outer.sampleStraight, B, width, height);

    // --- 3D panels ---------------------------------------------------------
    // Closed-state geometry (panel planes on the inside face; u = depth
    // from the main panel's inside face towards the front, v = down from
    // the top): main u=0, front inside face u=W (outer face u=W+t), lid
    // top v=0. The lid front + lock tongue hang OUTSIDE the front panel:
    // the lid-top panel is extended by (W-W2)+t+0.3 past the lid fold in
    // the 3D net only (cut/crease/bleed/overall above are untouched), so
    // the lid-front hinge and the lid front/tongue inside face sit at
    // u=W+t+0.3, clearing the front outer face instead of lying
    // coplanar with it. The tongue is split at its real crease
    // (tongueFoldY, fold 0 = coplanar continuation down the front) and
    // again at a flex line normally level with the lock-slot arc top:
    // the tip
    // segment angles inwards so it crosses the front plane u=W exactly
    // at the slot's outer (wing-end) depth and its tip ends behind the
    // front panel, i.e. the tip is in/behind the slit while the rest of
    // the tongue stays outside. The front panel carries the slot as a
    // `holes` loop (the slot outline closed across the wing ends) so the
    // tip can pass through it in 3D; the 2D slot cut is unchanged.
    // Bottom: dust flaps fold in first, the bottom flap closes under
    // them (depth W-V, V = bottom allowance) and the tuck folds up
    // INSIDE the front panel at u=W-V, so nothing protrudes past the
    // front or bottom planes.
    // Closed panel-plane bbox: L (x) by W+t+0.3 (u, lid front outside)
    // by H (v); the tongue tip stays at u>=0 and the tuck inside u<W.
    const rectPts = (x: number, y: number, w: number, h: number) =>
        [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
    const panel = (id: string, name: string, polygon: Pt[],
        parentId: string | undefined, foldAngle: number,
        hinge?: { a: Pt; b: Pt }, extra?: Partial<Panel>): Panel =>
        ({ id, name, polygon, parentId, foldAngle, hinge, side: 'outside', ...extra } as Panel);

    const lidClear = t + 0.3; // lid inside face clear of front outer face
    const lidExt = W - W2 + lidClear; // lid-top extension past the lid fold
    // Lock-slot hole in the front panel (only when it sits wholly inside
    // the panel below the window, as at every Pacdora-default size).
    const slotHole: Pt[][] | undefined =
        slotTopY > winBotY + 0.2 && slotOuterY < frontBotY - 0.2 &&
        1.5 * L2 < L / 2 - 0.2
            ? [[
                pt(cxF - 1.5 * L2, slotOuterY), pt(cxF - L2 / 2, slotChordY),
                ...Array.from({ length: 7 }, (_, k) => {
                    const phi = Math.asin(Math.min(1, L2 / 2 / slotR)) * ((k + 1) / 4 - 1);
                    return pt(cxF + slotR * Math.sin(phi),
                        slotTopY + slotR - slotR * Math.cos(phi));
                }),
                pt(cxF + L2 / 2, slotChordY), pt(cxF + 1.5 * L2, slotOuterY),
            ]]
            : undefined;
    // Tongue flex line + tip angle (see header comment). Depths are
    // closed-state v; a net point at y on the lid front/tongue sits at
    // v = (lidFoldY - lidExt) - y, the extended lid-top hinge being v=0.
    const slotTopDepth = slotTopY - bodyTopY;
    const slotOuterDepth = slotOuterY - bodyTopY;
    const lidDrop = D1 + tongueFoldY - lidExt; // closed tip depth
    const tongueFoldDepth = D1 - lidExt;
    // Flex at the slot arc top; if the tip is so long that crossing at
    // the slot would drive it through the back/liner (narrow W, long
    // tongue), move the flex line up towards the tongue crease, which
    // shallows the angle and keeps the crossing at the slot.
    let bendDepth = Math.min(Math.max(slotTopDepth, tongueFoldDepth + 1),
        Math.max(tongueFoldDepth + 1, lidDrop - 3));
    const thetas = (bend: number) => {
        const tipLen = Math.max(1, lidDrop - bend);
        return {
            cross: Math.atan2(lidClear, Math.max(1.5, slotOuterDepth - bend)),
            need: Math.asin(Math.min(0.9, (lidClear + t + 0.3) / tipLen)),
            // Tip plane stops t+0.3 clear of the main inside face.
            cap: Math.asin(Math.min(0.9,
                (lidClear + Math.max(t + 0.3, W - t - 0.3)) / tipLen)),
        };
    };
    for (let guard = 0; guard < 24; guard++) {
        const cur = thetas(bendDepth);
        if (cur.cap >= cur.cross || bendDepth <= tongueFoldDepth + 1) break;
        bendDepth = Math.max(tongueFoldDepth + 1,
            bendDepth - Math.max(1, (slotOuterDepth - bendDepth) * 0.5));
    }
    const bendY = lidFoldY - lidExt - bendDepth;
    const tipTh = thetas(bendDepth);
    const tipTheta = Math.min(Math.max(tipTh.cross, tipTh.need), tipTh.cap, 35 * Math.PI / 180);
    // Split the tongue outline at the flex line y=bendY.
    const arcPts = (c: XY, r: number, a: XY, b: XY, sweep: 0 | 1): Pt[] => {
        let a0 = Math.atan2(a[1] - c[1], a[0] - c[0]);
        let a1 = Math.atan2(b[1] - c[1], b[0] - c[0]);
        if (sweep === 1) { while (a1 <= a0) a1 += 2 * Math.PI; }
        else { while (a1 >= a0) a1 -= 2 * Math.PI; }
        return Array.from({ length: 5 }, (_, k) => {
            const ang = a0 + (a1 - a0) * (k + 1) / 6;
            return pt(c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang));
        });
    };
    const tongueOutline: Pt[] = [
        pt(x0, tongueFoldY), pt(qL[0], qL[1]),
        ...arcPts([L / 2, tongueFoldY], L / 2, qL, pL, 1), pt(pL[0], pL[1]),
        ...arcPts([L / 2, D6], D6, pL, pR, 1), pt(pR[0], pR[1]),
        ...arcPts([L / 2, tongueFoldY], L / 2, pR, qR, 1), pt(qR[0], qR[1]),
        pt(x1, tongueFoldY),
    ];
    const clipY = (poly: Pt[], keepBelow: boolean): Pt[] => {
        const out: Pt[] = [];
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length];
            const ain = keepBelow ? a.y >= bendY : a.y <= bendY;
            const bin = keepBelow ? b.y >= bendY : b.y <= bendY;
            if (ain) out.push(a);
            if (ain !== bin) {
                const s = (bendY - a.y) / (b.y - a.y);
                out.push(pt(a.x + s * (b.x - a.x), bendY));
            }
        }
        return out;
    };
    const tonguePoly = clipY(tongueOutline, true);
    const tongueTipPoly = clipY(tongueOutline, false);
    const bendXs = tongueTipPoly.filter((p) => Math.abs(p.y - bendY) < 0.01).map((p) => p.x);
    const bendA = bendXs.length ? Math.min(...bendXs) : L / 2 - 1;
    const bendB = bendXs.length ? Math.max(...bendXs) : L / 2 + 1;

    const panels: Panel[] = [
        panel('main', 'Main', rectPts(x0, bodyTopY, L, H), undefined, 0),
        panel('lid-top', 'Lid top', rectPts(x0, lidFoldY - lidExt, L, W2 + lidExt),
            'main', 90, { a: pt(x0, bodyTopY), b: pt(x1, bodyTopY) }),
        panel('lid-front', 'Lid front', rectPts(x0, tongueFoldY, L, Math.max(1, D1 - lidExt)),
            'lid-top', 90, { a: pt(x0, lidFoldY - lidExt), b: pt(x1, lidFoldY - lidExt) }),
        panel('lid-tongue', 'Lock tongue', tonguePoly,
            'lid-front', 0, { a: pt(x0, tongueFoldY), b: pt(x1, tongueFoldY) }),
        panel('lid-tongue-tip', 'Lock tongue tip', tongueTipPoly,
            'lid-tongue', f(tipTheta * 180 / Math.PI),
            { a: pt(bendA, bendY), b: pt(bendB, bendY) }, { faceOf: 'lid-tongue' }),
        panel('side-1', 'Side', rectPts(x1, sideTopY, W, frontBotY - sideTopY),
            'main', 90, { a: pt(x1, sideTopY), b: pt(x1, bodyBotY) }),
        panel('front', 'Front (window)',
            [pt(x2, sideTopY), pt(wTopCL[0], sideTopY), pt(wFootTL[0], wFootTL[1]),
                pt(wFootBL[0], wFootBL[1]), pt(wBotCL[0], winBotY),
                pt(wBotCR[0], winBotY), pt(wFootBR[0], wFootBR[1]),
                pt(wFootTR[0], wFootTR[1]), pt(wTopCR[0], sideTopY),
                pt(x3, sideTopY), pt(x3, frontBotY), pt(x2, frontBotY)],
            'side-1', 90, { a: pt(x2, sideTopY), b: pt(x2, frontBotY) },
            slotHole ? { holes: slotHole } : undefined),
        panel('side-2', 'Side', rectPts(x3, sideTopY, W - a, frontBotY - sideTopY),
            'front', 90, { a: pt(x3, sideTopY), b: pt(x3, frontBotY) }),
        panel('liner', 'Liner', rectPts(x4, linerTopY, L - t, linerBotY - linerTopY),
            'side-2', 90, { a: pt(x4, linerTopY), b: pt(x4, linerBotY) }),
        panel('dust-1', 'Dust flap',
            [pt(dustFoldX1, frontBotY), pt(x2 - AX1, frontBotY),
                pt(x2 - AX1, frontBotY + S), pt(x2 - AX1 - NX, frontBotY + S + NY),
                pt(x2 - AX1 - NX, dustBotY - AR),
                ...arcPts([x2 - AX1 - NX - AR, dustBotY - AR], AR,
                    [x2 - AX1 - NX, dustBotY - AR], [x2 - AX1 - NX - AR, dustBotY], 1),
                pt(x2 - AX1 - NX - AR, dustBotY), pt(x1 + AX, dustBotY),
                pt(dustP[0], dustP[1])],
            'side-1', 90, { a: pt(dustFoldX1, frontBotY), b: pt(x2 - AX1, frontBotY) }),
        panel('dust-2', 'Dust flap',
            dust2Trap
                ? [pt(x3 + AX, frontBotY), pt(x4, frontBotY),
                    pt(x4 - AX, frontBotY + AS), pt(x4 - AX, dustBotY),
                    pt(x3 + dust2BotInset, dustBotY), pt(x3 + AX, frontBotY + AS)]
                : [pt(x3 + AX1, frontBotY), pt(x4, frontBotY),
                    pt(x4 - (AX - t) - ATT, frontBotY + AS),
                    pt(x4 - (AX - t) - ATT, dustBotY), pt(x3 + AX1 + NX + AR, dustBotY),
                    ...arcPts([x3 + AX1 + NX + AR, dustBotY - AR], AR,
                        [x3 + AX1 + NX + AR, dustBotY], [x3 + AX1 + NX, dustBotY - AR], 1),
                    pt(x3 + AX1 + NX, dustBotY - AR),
                    pt(x3 + AX1 + NX, frontBotY + S + NY), pt(x3 + AX1, frontBotY + S)],
            'side-2', 90, { a: pt(x3 + AX1, frontBotY), b: pt(x4, frontBotY) }),
        panel('bottom-flap', 'Bottom flap',
            [pt(x0, bodyBotY), pt(x1, bodyBotY), pt(x1, flapSideY),
                ...arcPts([x1 - CX, flapSideY], CR1, [x1, flapSideY], [x1 - CX, slitY], 1),
                pt(x1 - CX, slitY), pt(x1 - CX, tuckFoldY), pt(CX, tuckFoldY),
                pt(CX, slitY),
                ...arcPts([CX, flapSideY], CR1, [CX, slitY], [x0, flapSideY], 1),
                pt(x0, flapSideY)],
            'main', 90, { a: pt(x0, bodyBotY), b: pt(x1, bodyBotY) }),
        panel('tuck', 'Tuck flap',
            [pt(CX, tuckFoldY), pt(L - CX, tuckFoldY), pt(L - CX - CT, height - CR),
                ...arcPts([L - CX - CR, height - CR], CR,
                    [L - CX - CT, height - CR], [L - CX - CR, height], 1),
                pt(L - CX - CR, height), pt(CX + CR, height),
                ...arcPts([CX + CR, height - CR], CR,
                    [CX + CR, height], [CX + CT, height - CR], 1),
                pt(CX + CT, height - CR)],
            'bottom-flap', 90, { a: pt(E, tuckFoldY), b: pt(L - E, tuckFoldY) }),
    ];
    // Tube stays folded; liner/dust/bottom/tuck close first (tuck last
    // of the bottom, up inside the front), then the lid top swings over
    // and the lid front + tongue come down outside the front, the tip
    // flexing into the slot at the very end.
    const STAGES: Record<string, [number, number]> = {
        main: [0, 0], 'side-1': [0, 0], front: [0, 0], 'side-2': [0, 0],
        liner: [0.05, 0.55], 'dust-1': [0.1, 0.6], 'dust-2': [0.1, 0.6],
        'bottom-flap': [0.25, 0.7], tuck: [0.55, 0.85],
        'lid-top': [0.5, 0.8], 'lid-front': [0.65, 0.92],
        'lid-tongue': [0.65, 0.92], 'lid-tongue-tip': [0.78, 1],
    };
    for (const p of panels) {
        p.foldStage = STAGES[p.id];
        if (p.id.startsWith('dust')) p.foldAngle = 89; // layer above bottom flap
        // Liner stays 90: flat against the main panel at u=t (88 drove
        // its free edge through the main panel).
    }

    return {
        panels,
        cutPath, creasePaths: creases, bleedPath, safePath: safePathFor(panels), bleed,
        overallSize: { minX: 0, minY: 0, maxX: width, maxY: height, width, height },
        sizes: {
            // Fitted from the single inspected point (t0.5): inner offsets
            // L-0.6 / W-1.1 / H-1.6, outer +0.4 each; scaled linearly in t.
            // NOT verified at other materials/thicknesses.
            inner: { length: L - 1.2 * t, width: W - 2.2 * t, depth: H - 3.2 * t },
            knife: { length: L, width: W, depth: H },
            outer: { length: L + 0.8 * t, width: W + 0.8 * t, depth: H + 0.8 * t },
            foldOffset: 0,
        },
    } as DielineResult;
}

/** Flap-label anchor points (on their own flap/panel) for the 2D editor. */
export function flipTop158230FlapLabelAnchors(
    Lraw: number, Wraw: number, Hraw: number, t: number,
): Record<string, Pt> {
    const { L, W, H } = clampFlipTop158230Dims(Lraw, Wraw, Hraw);
    const d = flipTop158230FlapDefaults(L, W, H, t);
    const tongueFoldY = d.lidD6 / 2 +
        Math.sqrt(Math.max(0, (L / 2) ** 2 - 3 * d.lidD6 ** 2 / 4));
    const lidFoldY = tongueFoldY + d.lidD1;
    const bodyTopY = lidFoldY + d.lidW2;
    const bodyBotY = bodyTopY + H;
    const tuckFoldY = bodyBotY +
        Math.max(1, W - flipTop158230BottomAllowance(t));
    const cxF = L + W + L / 2;
    const x4 = 2 * L + 2 * W - flipTop158230SideDeduction(t);
    return {
        lidW2: pt(L / 2, lidFoldY + d.lidW2 / 2),
        lidD1: pt(L / 2, tongueFoldY + d.lidD1 / 2),
        lidL2: pt(cxF, bodyTopY + t + d.windowY + d.tabD2 + d.tabD3),
        lidD6: pt(L / 2, d.lidD6 / 2),
        windowX: pt(cxF, bodyTopY + t + d.windowY / 2),
        windowY: pt(cxF + d.windowX / 4, bodyTopY + t + d.windowY / 2),
        windowT: pt(cxF - d.windowX / 2, bodyTopY + t + d.windowY / 2),
        windowR: pt(cxF + d.windowX / 2, bodyTopY + t + d.windowY),
        tabD2: pt(cxF, bodyTopY + t + d.windowY + d.tabD2 / 2),
        tabD3: pt(cxF + 1.5 * d.lidL2, bodyTopY + t + d.windowY + d.tabD2 + d.tabD3 / 2),
        tabD4: pt(cxF - d.lidL2 / 2, bodyTopY + t + d.windowY + d.tabD2 + d.tabD3 - d.tabD4 / 2),
        tuckC: pt(L / 2, tuckFoldY + d.tuckC / 2),
        tuckE: pt(d.tuckE / 2, tuckFoldY),
        tuckCX: pt(d.tuckCX, tuckFoldY + d.tuckY1),
        tuckY1: pt(d.tuckE, tuckFoldY + d.tuckY1 / 2),
        tuckY2: pt(d.tuckE, tuckFoldY - d.tuckY2 / 2),
        tuckCR1: pt(d.tuckE - d.tuckCR1, tuckFoldY + d.tuckY1),
        tuckCR: pt(d.tuckCX + d.tuckCR / 2, tuckFoldY + d.tuckC - d.tuckCR / 2),
        tuckCT: pt(L - d.tuckCX, tuckFoldY + d.tuckC / 2),
        dustA: pt(L + W / 2, bodyBotY - t + d.dustA / 2),
        dustAX: pt(L + d.dustAX / 2, bodyBotY - t + d.dustAS),
        dustAS: pt(L + d.dustAX, bodyBotY - t + d.dustAS / 2),
        dustS: pt(L + W - d.dustAX1, bodyBotY - t + d.dustS / 2),
        dustNX: pt(L + W - d.dustAX1 - d.dustNX / 2, bodyBotY - t + d.dustS + d.dustNY / 2),
        dustNY: pt(L + W - d.dustAX1 - d.dustNX, bodyBotY - t + d.dustS + d.dustNY / 2),
        dustAR: pt(L + W - d.dustAX1 - d.dustNX - d.dustAR / 2, bodyBotY - t + d.dustA - d.dustAR / 2),
        dustAX1: pt(L + W - d.dustAX1 / 2, bodyBotY - t),
        dustATT: pt(x4 - (d.dustAX - t), bodyBotY - t + d.dustAS / 2),
        dustR: pt(L + d.dustR, bodyBotY),
        easyX1: pt(L + W, bodyTopY + H / 2),
        easyX2: pt(L + W, bodyTopY + H / 2 + d.easyX1 + d.easyX2 / 2),
        easyOffset: pt(x4, bodyTopY + H / 2),
    };
}
