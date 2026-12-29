/**
 * Pacdora 362110 "Tall bottle snap cover" — project adapter.
 * Entry: generateSnapCover362110Dieline(params: BoxParams): DielineResult.
 * Geometry/pieces/bleed/Info/limits preserved verbatim from the cloud
 * generator workspace/newboxes/362110/snap-cover-362110.ts (DXF-matched
 * at default; see that folder's README/WIRING for measured vs assumed).
 * BoxParams may be mm or inches (converted to mm like the sibling
 * rigid generators); board thickness is
 * params.rigid?.boardThickness ?? params.thickness, clamped by
 * thicknessMax362110() (0.5 min; Pacdora tmax is dimension-dependent:
 * 1 at L41, 3 at default, 4 at L1000, 2 at W1000 with the other dims
 * at default — tier boundaries between those points were not read,
 * see thicknessMax362110).
 * The 8 piece ids are carried in parts/sheetLabels/editorStack/
 * partPaths and on panels/chipboard via a cast: DesignPartKey in
 * @/types/design has no snap-cover keys yet — add the 8 ids there
 * when wiring the catalogue and the casts can be dropped.
 *
 * MEASURED (inspection 2026-12-28 + Pacdora DXF 2026-12-29,
 * tall_box_bottle_box_with_snap_cover_113.5_113.5_258.5_mm.dxf):
 *   manufacture 113.5 x 113.5 x 258.5, board t=2, range 0.5-3 at default,
 *   inner 109.5 x 109.5 x 254.5, outer 113.8 x 113.8 x 258.8.
 *   Limits: Lmin 41, Wmin 31, Hmin 41 (no max limits read).
 *   Rules: inner = manufacture - 2t, outer = manufacture + 0.3 (every axis).
 *   tmax is DIMENSION DEPENDENT (other dims at default): 1 at L41,
 *   3 at default, 4 at L1000, 2 at W1000. No other tmax point, and no
 *   H-dependence, was read.
 *   DXF: 345 entities (229 cuts / 40 folds / 76 bleeds), 8 pieces named by
 *   DXF blocks (superseding the inspection paraphrase): Bottom/Main/
 *   TopA/TopB facepaper (bleed 3) + Bottom/Main/TopA/TopB greyboard
 *   (no bleed). Cut extents at default (mm):
 *     bottom-facepaper 112.5x112.5   main-facepaper 469.75x300
 *     top-facepaper-a  148x180.05    top-facepaper-b 103x160.55
 *     bottom-greyboard 113.5x113.5   main-greyboard 454x258.5
 *     top-greyboard-a  107.7x136.45  top-greyboard-b 300x25
 *   Sheet layout: Pacdora canvas 4x2 grid (see layout in generator),
 *   45 column / 115 row gaps (canvas-measured, see
 *   SNAP_COVER_362110.sheetGapX/Y); DXF
 *   itself stacks pieces left-aligned (cut extent
 *   469.75 x 1916.55) — local geometry is the DXF geometry.
 *   This generator reproduces every DXF cut/fold/bleed vertex at the
 *   default size (see fixture + test for lengths/counts).
 *
 * GENERIC FORMULAS (one DXF at square L=W cannot prove L-vs-W assignment
 * or which constants scale; choices below are labelled assumptions,
 * exact at default, guarded so limit sizes stay valid):
 *   bottom-facepaper (L-1)x(W-1) r1; main-facepaper panels
 *   [L-0.75, W+0.5, L+0.5, W+0.5] + glue 15, height 15+(H+0.5)+t+24;
 *   top-facepaper-a centre (L-2t-1.5)x(W-2t-1.5), side wrap 18+t,
 *   bottom 15+t+29.05, top flap 26; top-facepaper-b width L-10.5,
 *   centre height L-2t-1.5, bottom 26.55, top 26;
 *   bottom-greyboard LxW, tabs depth t, base width round(panel/3),
 *   tip base-0.5; main-greyboard (2L+2W)xH, bottom notches depth t
 *   width round(panel/3), side finger joints depth t (end finger 15,
 *   inner fingers target ~45.7, fitted weights when count is 5);
 *   top-greyboard-a (L-2t-1.8)x(L-2t-1.8) + flap 28.75;
 *   top-greyboard-b panels [W-2t-12.5, L-2t-3.5, W-2t-12.5] x 25.
 *   Dimension behaviour measured on Pacdora (2026-12-29, L80/150,
 *   W80/150, H180/340 vs default): L changes all 8 pieces; W changes
 *   pieces 1,2,3,4,6,8 only — cover hard board (5, top-greyboard-a)
 *   and inside cover wrap (7, top-facepaper-b) are UNCHANGED, so both
 *   their axes are L-driven above (the square default DXF cannot
 *   distinguish L from W there); H changes only the exterior hard
 *   board (2) and exterior wrap (4) heights.
 *   Snap notch/holes are fixed-size features (facepaper notch outer
 *   half 8.392 / holes 11x6 at centre +/-14; greyboard notch half
 *   7.892 / holes 10x5 at +/-14), clamped only if a limit size is too
 *   narrow. Turn-ins/glue/flap constants (15/18/24/26/28.75...) fixed.
 *   Bleed polygons use the DXF bleed vertices expressed relative to
 *   folds/centres (nominal 3 offset; Pacdora's buffer trims V/arc
 *   apexes by ~0.05-0.12, reproduced at default via fitted constants).
 */

import { offset, polygonsToPath } from '../geometry';
import type { BoxParams, DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';

/** Safe line: each printed panel shrunk by SAFE_MM (3), as buildDielineResult does for
 *  standard boxes (result.ts SAFE_MM). Hard/grey board is cut, not printed: no safe zone.
 *  These generators hand-build their result, so safePath was '' and the editor's safe-line
 *  toggle drew nothing. Pacdora DXF has no safe layer; this is the editor's own margin. */
function safePathFor(panels: Panel[]): string {
    const board = (p: Panel) => /hard|greyboard|-board/.test(p.part ?? p.id);
    const printed = panels.filter((p) => !board(p));
    return polygonsToPath(offset((printed.length ? printed : panels).map((p) => p.polygon), -3));
}

export type SnapCover362110Params = {
    length: number; width: number; depth: number; thickness: number;
};
export type Segment362110 = {
    layer: 'cut' | 'fold' | 'bleed'; kind: 'line' | 'arc';
    a: Pt; b: Pt; r?: number; center?: Pt; length: number;
};
export type Piece362110 = {
    id: string; name: string; kind: 'facepaper' | 'greyboard';
    x: number; y: number; width: number; height: number;
    cutLength: number; foldLength: number; bleedLength: number;
    cutCount: number; foldCount: number; bleedCount: number;
    segments: Segment362110[]; // local DXF coords (y-up), origin at cut bbox min
};

export const SNAP_COVER_362110 = {
    pacdoraId: '362110',
    defaults: { length: 113.5, width: 113.5, depth: 258.5, thickness: 2 },
    limits: { lengthMin: 41, widthMin: 31, depthMin: 41 },
    thicknessRange: { min: 0.5, maxAtDefault: 3, maxDimensionDependent: true },
    // Canvas gaps between pieces, measured on Pacdora at 200x250x50
    // (2026-12-29 screenshots, 0.257px/mm): column starts pitch
    // 249/943/249mm over column widths 200/900/199 (gap ~45), but
    // the cover row starts 365mm below the top row over a 250mm
    // top row (gap ~115, including the cover row's label space).
    // A single 40 gap put the cover row ~75mm too high; the earlier
    // single 90 (the DXF stack gap) pushed the exterior wrapping
    // strip far right at large L/W. Piece geometry is unchanged;
    // only grid placement.
    wrapAllowance: 0.15, bleed: 3, sheetGapX: 45, sheetGapY: 115,
};

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const pt = (x: number, y: number): Pt => ({ x: r3(x), y: r3(y) });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampDims362110(length: number, width: number, depth: number) {
    const { lengthMin, widthMin, depthMin } = SNAP_COVER_362110.limits;
    return {
        length: Math.max(lengthMin, length),
        width: Math.max(widthMin, width),
        depth: Math.max(depthMin, depth),
    };
}

/**
 * Board-thickness cap. Pacdora readings (other dims at default):
 * tmax 1 at L41, 3 at 113.5x113.5x258.5, 4 at L1000, 2 at W1000.
 * So the cap rises with L and falls for very large W; no H-dependence
 * was read. The tiers below are a generic fitted approximation that
 * reproduces all four readings — the boundary values between them
 * (and any H effect) are NOT measured and need a Pacdora sweep to
 * pin down. The previous cap (min(3, minDim/4-0.25)) failed three of
 * the four readings: it allowed t3 at L41 and at W1000, and forbade
 * t4 at L1000, which also made inner = manufacture-2t wrong there.
 */
export function thicknessMax362110(length: number, width: number, depth: number) {
    const d = clampDims362110(length, width, depth); // H: no tmax effect read
    const byLength = d.length < 60 ? 1 : d.length < 100 ? 2 : d.length < 400 ? 3 : 4;
    const byWidth = d.width > 700 ? 2 : d.width > 400 ? 3 : 4;
    return Math.min(byLength, byWidth);
}

type Step = { to: Pt; arc?: { r: number; center: Pt } };
function loopSegs(layer: Segment362110['layer'], start: Pt, steps: Step[]): Segment362110[] {
    const segs: Segment362110[] = [];
    let cur = start;
    for (const s of steps) {
        let length: number;
        if (s.arc) {
            const a1 = Math.atan2(cur.y - s.arc.center.y, cur.x - s.arc.center.x);
            const a2 = Math.atan2(s.to.y - s.arc.center.y, s.to.x - s.arc.center.x);
            let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
            length = s.arc.r * d;
            segs.push({ layer, kind: 'arc', a: cur, b: s.to, r: s.arc.r, center: s.arc.center, length });
        } else {
            length = Math.hypot(s.to.x - cur.x, s.to.y - cur.y);
            segs.push({ layer, kind: 'line', a: cur, b: s.to, length });
        }
        cur = s.to;
    }
    return segs;
}
const poly = (layer: Segment362110['layer'], pts: Pt[]) =>
    loopSegs(layer, pts[0], [...pts.slice(1), pts[0]].map((to) => ({ to })));
const seg = (a: Pt, b: Pt): Segment362110 =>
    ({ layer: 'fold', kind: 'line', a, b, length: Math.hypot(b.x - a.x, b.y - a.y) });
const rectPts = (x: number, y: number, w: number, h: number): Pt[] =>
    [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];

/** Snap holes: fixed 28 spacing, clamped inside narrow limit pieces. */
const holeOffset = (width: number, holeW: number) =>
    clamp(width / 2 - holeW / 2 - 2, 0, 14);
function holeLoops(cx: number, y0: number, w: number, h: number, off: number) {
    return [cx - off, cx + off].map((c) => rectPts(c - w / 2, y0, w, h));
}

interface BuiltPiece {
    id: string; name: string; kind: Piece362110['kind'];
    width: number; height: number; segments: Segment362110[];
    /** Outer cut outline (local y-up, arcs sampled). Panel polygons are
     *  clipped to it below: plain panel rectangles filled past the blue
     *  cut line at finger joints, bottom notches, snap notch and
     *  chamfers (Sarim screenshot 2026-12-29, main greyboard). */
    outline: Pt[];
    panels: { id: string; name: string; polygon: Pt[]; hinge?: { a: Pt; b: Pt };
        parentId?: string; foldAngle?: number; side?: 'outside' | 'inside'; holes?: Pt[][] }[];
}

/** Sample the minor arc from->to about center (panel-fill outline only;
 *  cut/crease/bleed segments keep their true arcs). */
function arcSample(from: Pt, to: Pt, center: Pt, r: number): Pt[] {
    const a1 = Math.atan2(from.y - center.y, from.x - center.x);
    let d = Math.atan2(to.y - center.y, to.x - center.x) - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(d) / (Math.PI / 12)));
    return Array.from({ length: n }, (_, i) => {
        const a = a1 + (d * (i + 1)) / n;
        return pt(center.x + r * Math.cos(a), center.y + r * Math.sin(a));
    });
}

/** Intersection of the (concave) cut outline with a panel rectangle:
 *  Sutherland-Hodgman clip of the outline by the rect's half-planes.
 *  Result winding normalised CCW (y-up) like rectPts, so the editor's
 *  y-down flip + reverse keeps every panel's side reading the same. */
function panelInsideCut(outline: Pt[], rect: Pt[]): Pt[] {
    const xs = rect.map((v) => v.x), ys = rect.map((v) => v.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    let polyPts = outline;
    const clip = (inside: (v: Pt) => boolean, cross: (a: Pt, b: Pt) => Pt) => {
        const out: Pt[] = [];
        for (let i = 0; i < polyPts.length; i++) {
            const cur = polyPts[i], prev = polyPts[(i + polyPts.length - 1) % polyPts.length];
            if (inside(cur)) {
                if (!inside(prev)) out.push(cross(prev, cur));
                out.push(cur);
            } else if (inside(prev)) out.push(cross(prev, cur));
        }
        polyPts = out;
    };
    const atX = (x: number) => (a: Pt, b: Pt) =>
        pt(x, a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x));
    const atY = (y: number) => (a: Pt, b: Pt) =>
        pt(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y);
    clip((v) => v.x >= x0, atX(x0));
    clip((v) => v.x <= x1, atX(x1));
    clip((v) => v.y >= y0, atY(y0));
    clip((v) => v.y <= y1, atY(y1));
    const dedup = polyPts.filter((v, i) => i === 0
        || Math.abs(v.x - polyPts[i - 1].x) > 1e-9 || Math.abs(v.y - polyPts[i - 1].y) > 1e-9);
    if (dedup.length > 1
        && Math.abs(dedup[0].x - dedup[dedup.length - 1].x) < 1e-9
        && Math.abs(dedup[0].y - dedup[dedup.length - 1].y) < 1e-9) dedup.pop();
    if (dedup.length < 3) return rect;
    let area = 0;
    for (let i = 0; i < dedup.length; i++) {
        const a = dedup[i], b = dedup[(i + 1) % dedup.length];
        area += a.x * b.y - b.x * a.y;
    }
    return area < 0 ? dedup.reverse() : dedup;
}

function buildPieces(L: number, W: number, H: number, t: number): BuiltPiece[] {
    const pieces: BuiltPiece[] = [];

    // --- 1 bottom facepaper: (L-1)x(W-1), r1 corners, chamfered bleed ---
    {
        const w = L - 1, h = W - 1, r = 1;
        const cut = loopSegs('cut', pt(r, h), [
            { to: pt(w - r, h) }, { to: pt(w, h - r), arc: { r, center: pt(w - r, h - r) } },
            { to: pt(w, r) }, { to: pt(w - r, 0), arc: { r, center: pt(w - r, r) } },
            { to: pt(r, 0) }, { to: pt(0, r), arc: { r, center: pt(r, r) } },
            { to: pt(0, h - r) }, { to: pt(r, h), arc: { r, center: pt(r, h - r) } },
        ]);
        const o = 2.951, c = 0.552; // DXF bleed: 3 nominal, buffer-trimmed
        const bleed = poly('bleed', [
            pt(-o, -c), pt(-o, h + c), pt(-c, h + o), pt(w + c, h + o),
            pt(w + o, h + c), pt(w + o, -c), pt(w + c, -o), pt(-c, -o),
        ]);
        const outline: Pt[] = [pt(r, h), pt(w - r, h),
            ...arcSample(pt(w - r, h), pt(w, h - r), pt(w - r, h - r), r),
            pt(w, r), ...arcSample(pt(w, r), pt(w - r, 0), pt(w - r, r), r),
            pt(r, 0), ...arcSample(pt(r, 0), pt(0, r), pt(r, r), r),
            pt(0, h - r), ...arcSample(pt(0, h - r), pt(r, h), pt(r, h - r), r)];
        pieces.push({ id: 'bottom-facepaper', name: 'Bottom facepaper', kind: 'facepaper',
            width: w, height: h, segments: [...cut, ...bleed], outline,
            panels: [{ id: 'bottom-facepaper-panel', name: 'Bottom facepaper', polygon: rectPts(0, 0, w, h) }] });
    }

    // --- 2 main facepaper: 4 panels + glue, bottom turn-in, top flaps ---
    {
        const pw = [L - 0.75, W + 0.5, L + 0.5, W + 0.5];
        const px = [0, pw[0], pw[0] + pw[1], pw[0] + pw[1] + pw[2]];
        const p4 = px[3] + pw[3], glue = 15, width = p4 + glue;
        const yBot = 15, yTop = yBot + H + 0.5, yFold = yTop + t, yMax = yFold + 24;
        const steps: Step[] = [];
        const to = (x: number, y: number) => steps.push({ to: pt(x, y) });
        const arcTo = (x: number, y: number, cx: number, cy: number) =>
            steps.push({ to: pt(x, y), arc: { r: 0.5, center: pt(cx, cy) } });
        // top edge left -> right (start at left edge, main top)
        to(0, yTop + 0.25); to(1.615, yFold); to(2.876, yFold + 1.366);
        arcTo(3.008, yFold + 1.683, 2.509, yFold + 1.705); to(4, yMax);
        for (let i = 0; i < 4; i++) {
            const right = px[i] + pw[i];
            to(right - 4, yMax);
            if (i < 3) {
                to(right - 3.01, yFold + 1.721);
                arcTo(right - 2.83, yFold + 1.359, right - 2.51, yFold + 1.743);
                to(right - 1.2, yFold); to(right - 0.32, yFold - 0.733);
                arcTo(right, yFold - 0.849, right, yFold - 0.349);
                arcTo(right + 0.32, yFold - 0.733, right, yFold - 0.349);
                to(right + 1.2, yFold); to(right + 2.83, yFold + 1.359);
                arcTo(right + 3.01, yFold + 1.721, right + 2.51, yFold + 1.743);
                to(right + 4, yMax);
            }
        }
        to(p4 - 3, yFold); to(p4, yTop); to(width, yTop - 1.312);
        to(width, yBot + 1.312); to(p4, yBot); to(p4 - 15, 0);
        // bottom edge right -> left with V notches at panel folds
        for (let i = 3; i >= 1; i--) {
            const f = px[i];
            to(f + 14.457, 0); to(f + 0.354, yBot - 0.896);
            arcTo(f, yBot - 0.75, f, yBot - 1.25);
            arcTo(f - 0.354, yBot - 0.896, f, yBot - 1.25);
            to(f - 14.457, 0);
        }
        to(14.75, 0); to(0, yBot - 0.25); to(0.25, yBot + 3);
        to(0.25, yTop - 3); to(0, yTop);
        const cut = loopSegs('cut', pt(0, yTop), steps);
        const outline: Pt[] = [pt(0, yTop)];
        for (const st of steps) {
            if (st.arc) outline.push(...arcSample(outline[outline.length - 1], st.to, st.arc.center, st.arc.r));
            else outline.push(st.to);
        }
        if (outline.length > 1 && outline[outline.length - 1].x === outline[0].x
            && outline[outline.length - 1].y === outline[0].y) outline.pop();
        // bleed (DXF vertices relative to folds)
        const bp: Pt[] = [pt(px[1] + 0.075, yFold + 3.261)];
        for (let i = 1; i < 4; i++) {
            bp.push(pt(px[i] + 1.13, yMax + 3), pt(px[i] + pw[i] - (i === 3 ? 1.122 : 1.151), yMax + 3));
            if (i < 3) bp.push(pt(px[i + 1] + 0.075, yFold + 3.261));
        }
        bp.push(pt(p4 - 0.066, yTop + 3.65), pt(p4 + 1.026, yTop + 2.922),
            pt(width + 3, yTop + 1.437), pt(width + 3, yBot - 1.437),
            pt(p4 + 1.349, yBot - 2.893), pt(p4 - 13.757, -3));
        for (let i = 3; i >= 1; i--) {
            const f = px[i];
            bp.push(pt(f + 13.227, -3), pt(f - 0.088, 10.126), pt(f - 13.214, -3));
        }
        bp.push(pt(13.507, -3), pt(-3.097, yBot - 1.396), pt(-2.75, yBot + 3.115),
            pt(-2.75, yTop - 3.115), pt(-3.088, yTop + 1.278), pt(0.058, yTop + 4.868),
            pt(1.13, yMax + 3), pt(px[1] - 1.151, yMax + 3));
        const bleed = poly('bleed', bp);
        const folds: Segment362110[] = [];
        for (let i = 0; i < 4; i++) {
            const x0 = px[i], x1 = px[i] + pw[i];
            folds.push(seg(pt(x0, yBot), pt(x1, yBot)), seg(pt(x0, yTop), pt(x1, yTop)));
            folds.push(seg(pt(x1, yBot), pt(x1, yTop)));
            const fx0 = i === 0 ? 1.615 : x0 + 1.2;
            const fx1 = i === 3 ? p4 - 3 : x1 - 1.2;
            folds.push(seg(pt(fx0, yFold), pt(fx1, yFold)));
        }
        const panels: BuiltPiece['panels'] = pw.map((w, i) => ({
            id: `main-facepaper-wall-${i + 1}`, name: 'Main facepaper wall',
            polygon: rectPts(px[i], yBot, w, H + 0.5),
            hinge: i === 0 ? undefined : { a: pt(px[i], yBot), b: pt(px[i], yTop) },
            parentId: i === 0 ? undefined : `main-facepaper-wall-${i}`,
            foldAngle: i === 0 ? 0 : 90,
        }));
        panels.push({ id: 'main-facepaper-glue', name: 'Main facepaper glue',
            polygon: rectPts(p4, yBot, glue, H + 0.5),
            hinge: { a: pt(p4, yBot), b: pt(p4, yTop) },
            parentId: 'main-facepaper-wall-4', foldAngle: 90 });
        pieces.push({ id: 'main-facepaper', name: 'Main facepaper', kind: 'facepaper',
            width, height: yMax, segments: [...cut, ...bleed, ...folds], outline, panels });
    }

    // --- 3 top facepaper A ---
    {
        const cw = L - 2 * t - 1.5, ch = W - 2 * t - 1.5;
        const s = 18 + t, b = 15 + t + 29.05, top = 26;
        const width = cw + 2 * s, height = b + ch + top, cx = width / 2;
        const nHalf = 8.392, nIn = 5.392;
        const diagBotL = Math.min(s + 12.586, cx - nHalf - 2);
        const diagBotR = Math.max(width - s - 12.586, cx + nHalf + 2);
        const inset = Math.min(4.585, cw / 2 - 1);
        const outline = [
            pt(0, b), pt(0, b + ch - 1.181), pt(s - 6.5, b + ch), pt(s, b + ch),
            pt(s + inset, height), pt(s + cw - inset, height), pt(s + cw, b + ch),
            pt(width - s + 6.5, b + ch), pt(width, b + ch - 1.181), pt(width, b),
            pt(width, b - 13.946), pt(s + cw + t, 15 + t), pt(s + cw, 15),
            pt(diagBotR, 0), pt(cx + nHalf, 0), pt(cx + nHalf, 22.3),
            pt(cx + nIn, 25.3), pt(cx + nIn, 31.8), pt(cx - nIn, 31.8),
            pt(cx - nIn, 25.3), pt(cx - nHalf, 22.3), pt(cx - nHalf, 17),
            pt(cx - nHalf, 0), pt(diagBotL, 0), pt(s, 15), pt(s - t, 15 + t),
            pt(0, b - 13.946),
        ];
        const holes = holeLoops(cx, 33.55, 11, 6, holeOffset(width, 11));
        const cut = [...poly('cut', outline), ...holes.flatMap((h) => poly('cut', h))];
        const bleed = poly('bleed', [
            pt(s + cw + 2.517, b + ch + 3), pt(width - s + 6.631, b + ch + 3),
            pt(width + 3, b + ch + 1.568), pt(width + 3, b - 15.345),
            pt(s + cw + 4.029, 14.786), pt(s + cw + 2.214, 12.971),
            pt(Math.max(width - s - 11.188, cx + nIn + 2), -3), pt(cx + nIn, -3),
            pt(cx + nIn, 21.057), pt(cx + 2.392, 24.057), pt(cx + 2.392, 28.8),
            pt(cx - 2.392, 28.8), pt(cx - 2.392, 24.057), pt(cx - nIn, 21.057),
            pt(cx - nIn, -3), pt(Math.min(s + 11.188, cx - nIn - 2), -3),
            pt(s - 2.214, 12.971), pt(s - 4.029, 14.786), pt(-3, b - 15.345),
            pt(-3, b + ch + 1.568), pt(s - 6.631, b + ch + 3), pt(s - 2.517, b + ch + 3),
            pt(s + 2.067, height + 3), pt(s + cw - 2.067, height + 3),
        ]);
        const folds = [
            seg(pt(s, b + ch), pt(s + cw, b + ch)), seg(pt(s + cw, b + ch), pt(s + cw, b)),
            seg(pt(s + cw, b), pt(s, b)), seg(pt(s, b), pt(s, b + ch)),
            seg(pt(s + cw, b), pt(s + cw, 15 + t)), seg(pt(s + cw, 15 + t), pt(cx + nHalf, 15 + t)),
            seg(pt(cx - nHalf, 15 + t), pt(s, 15 + t)), seg(pt(s, 15 + t), pt(s, b)),
            seg(pt(s + cw, 15), pt(cx + nHalf, 15)), seg(pt(cx - nHalf, 15), pt(s, 15)),
            seg(pt(s - t, b), pt(s - t, b + ch)), seg(pt(s - t, 15 + t), pt(s - t, b)),
            seg(pt(s + cw + t, b + ch), pt(s + cw + t, b)), seg(pt(s + cw + t, b), pt(s + cw + t, 15 + t)),
            seg(pt(s - t, b), pt(0, b)), seg(pt(width, b), pt(s + cw + t, b)),
        ];
        pieces.push({ id: 'top-facepaper-a', name: 'Top facepaper A', kind: 'facepaper',
            width, height, segments: [...cut, ...bleed, ...folds], outline,
            panels: [
                { id: 'top-facepaper-a-centre', name: 'Top facepaper A', polygon: rectPts(s, b, cw, ch), side: 'outside' },
                { id: 'top-facepaper-a-flap', name: 'Top facepaper A snap flap',
                    polygon: rectPts(s, 0, cw, b), holes,
                    hinge: { a: pt(s, b), b: pt(s + cw, b) },
                    parentId: 'top-facepaper-a-centre', foldAngle: 90 },
            ] });
    }

    // --- 4 top facepaper B ---
    {
        // Inside cover wrap: Pacdora leaves this piece unchanged when
        // W changes (W80/150), so centre height is L-driven, not W.
        const width = L - 10.5, ch = L - 2 * t - 1.5;
        const bot = 26.55, top = 26, height = bot + ch + top, cx = width / 2;
        const nHalf = Math.min(8.392, width / 2 - 2), nIn = nHalf - 3;
        const outline = [
            pt(0, height), pt(width, height), pt(width, bot + ch), pt(width, 0), pt(cx + nHalf, 0),
            pt(cx + nHalf, 3.3), pt(cx + nIn, 6.3), pt(cx + nIn, 12.8),
            pt(cx - nIn, 12.8), pt(cx - nIn, 6.3), pt(cx - nHalf, 3.3),
            pt(cx - nHalf, 0), pt(0, 0), pt(0, bot),
        ];
        const holes = holeLoops(cx, 14.05, 11, 6, holeOffset(width, 11));
        const cut = [...poly('cut', outline), ...holes.flatMap((h) => poly('cut', h))];
        const bleed = poly('bleed', [
            pt(width + 3, -3), pt(cx + nIn, -3), pt(cx + nIn, 2.057),
            pt(cx + 2.392, 5.057), pt(cx + 2.392, 9.8), pt(cx - 2.392, 9.8),
            pt(cx - 2.392, 5.057), pt(cx - nIn, 2.057), pt(cx - nIn, -3),
            pt(-3, -3), pt(-3, height + 3), pt(width + 3, height + 3),
        ]);
        const folds = [seg(pt(0, bot + ch), pt(width, bot + ch)), seg(pt(width, bot), pt(0, bot))];
        pieces.push({ id: 'top-facepaper-b', name: 'Top facepaper B', kind: 'facepaper',
            width, height, segments: [...cut, ...bleed, ...folds], outline,
            panels: [
                { id: 'top-facepaper-b-centre', name: 'Top facepaper B', polygon: rectPts(0, bot, width, ch), side: 'inside' },
                { id: 'top-facepaper-b-flap', name: 'Top facepaper B snap flap',
                    polygon: rectPts(0, 0, width, bot), holes,
                    hinge: { a: pt(0, bot), b: pt(width, bot) },
                    parentId: 'top-facepaper-b-centre', foldAngle: 90, side: 'inside' },
            ] });
    }

    // --- 5 bottom greyboard: LxW with snap tabs on all sides ---
    {
        const tab = (panel: number) => {
            const base = Math.round(panel / 3);
            return { baseHalf: base / 2, tipHalf: base / 2 - 0.25 };
        };
        const tx = tab(L), ty = tab(W);
        const outline = [
            pt(t, W - t), pt(L / 2 - tx.baseHalf, W - t), pt(L / 2 - tx.tipHalf, W),
            pt(L / 2 + tx.tipHalf, W), pt(L / 2 + tx.baseHalf, W - t), pt(L - t, W - t),
            pt(L - t, W / 2 + ty.baseHalf), pt(L, W / 2 + ty.tipHalf),
            pt(L, W / 2 - ty.tipHalf), pt(L - t, W / 2 - ty.baseHalf), pt(L - t, t),
            pt(L / 2 + tx.baseHalf, t), pt(L / 2 + tx.tipHalf, 0),
            pt(L / 2 - tx.tipHalf, 0), pt(L / 2 - tx.baseHalf, t), pt(t, t),
            pt(t, W / 2 - ty.baseHalf), pt(0, W / 2 - ty.tipHalf),
            pt(0, W / 2 + ty.tipHalf), pt(t, W / 2 + ty.baseHalf),
        ];
        pieces.push({ id: 'bottom-greyboard', name: 'Bottom greyboard', kind: 'greyboard',
            width: L, height: W, segments: poly('cut', outline), outline,
            panels: [{ id: 'bottom-greyboard-panel', name: 'Bottom greyboard',
                polygon: rectPts(0, 0, L, W) }] });
    }

    // --- 6 main greyboard: 4-wall strip, bottom notches, finger joints ---
    {
        const pw = [L, W, L, W];
        const px = [0, L, L + W, 2 * L + W];
        const width = 2 * L + 2 * W;
        // finger boundaries
        const end = Math.min(15, H / 4), span = H - 2 * end;
        const n = Math.max(1, Math.round(span / 45.7));
        const weights = n === 5 ? [51, 42.25, 42, 42.25, 51] : Array(n).fill(span / n);
        const wSum = weights.reduce((a, b) => a + b, 0);
        const bounds = [end];
        let acc = end;
        for (let i = 0; i < n - 1; i++) { acc += (weights[i] / wSum) * span; bounds.push(acc); }
        bounds.push(H - end);
        // outline: top -> right fingers down -> bottom notches -> left fingers up
        const pts: Pt[] = [pt(0, H), pt(width - t, H)];
        // right side: recess at top, protruding fingers between bounds pairs
        let y = H;
        for (let i = bounds.length - 1; i >= 0; i -= 2) {
            const hi = bounds[i], lo = bounds[i - 1] ?? 0;
            pts.push(pt(width - t, hi), pt(width, hi - 0.25), pt(width, lo + 0.25), pt(width - t, lo));
            y = lo;
        }
        if (y > 0) pts.push(pt(width - t, 0));
        // bottom edge right -> left with centred notches per panel
        for (let i = 3; i >= 0; i--) {
            const c = px[i] + pw[i] / 2, half = Math.round(pw[i] / 3) / 2;
            pts.push(pt(c + half, 0), pt(c + half, t), pt(c - half, t), pt(c - half, 0));
            if (i > 0) pts.push(pt(px[i], 0));
        }
        // left side: protruding at ends, recesses between bounds pairs
        pts.push(pt(0, 0));
        for (let i = 0; i < bounds.length; i += 2) {
            const lo = bounds[i], hi = bounds[i + 1] ?? H;
            pts.push(pt(0, lo), pt(t, lo), pt(t, hi), pt(0, hi));
        }
        pts.push(pt(0, H));
        // drop consecutive duplicates
        const outline = pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
        if (outline.length > 1 && outline[outline.length - 1].x === outline[0].x
            && outline[outline.length - 1].y === outline[0].y) outline.pop();
        const folds = [seg(pt(L, H), pt(L, 0)), seg(pt(L + W, H), pt(L + W, 0)),
            seg(pt(2 * L + W, H), pt(2 * L + W, 0))];
        const panels: BuiltPiece['panels'] = pw.map((w, i) => ({
            id: `main-greyboard-wall-${i + 1}`, name: 'Main greyboard wall',
            polygon: rectPts(px[i], 0, w, H),
            hinge: i === 0 ? undefined : { a: pt(px[i], 0), b: pt(px[i], H) },
            parentId: i === 0 ? undefined : `main-greyboard-wall-${i}`,
            foldAngle: i === 0 ? 0 : 90,
        }));
        pieces.push({ id: 'main-greyboard', name: 'Main greyboard', kind: 'greyboard',
            width, height: H, segments: [...poly('cut', outline), ...folds], outline, panels });
    }

    // --- 7 top greyboard A ---
    {
        // Cover hard board: Pacdora leaves this piece unchanged when
        // W changes (W80/150), so main height is L-driven, not W.
        const w = L - 2 * t - 1.8, mainH = L - 2 * t - 1.8, flap = 28.75;
        const height = mainH + flap, cx = w / 2;
        const nHalf = Math.min(7.892, w / 2 - 2), nIn = nHalf - 3;
        const outline = [
            pt(0, height), pt(w, height), pt(w, flap), pt(w, 0.3), pt(w - 6, 0),
            pt(cx + nHalf, 0), pt(cx + nHalf, 5), pt(cx + nIn, 8), pt(cx + nIn, 14),
            pt(cx - nIn, 14), pt(cx - nIn, 8), pt(cx - nHalf, 5), pt(cx - nHalf, 0),
            pt(6, 0), pt(0, 0.3), pt(0, flap),
        ];
        const holes = holeLoops(cx, 16.75, 10, 5, holeOffset(w, 10));
        const cut = [...poly('cut', outline), ...holes.flatMap((h) => poly('cut', h))];
        const folds = [seg(pt(w, flap), pt(0, flap))];
        pieces.push({ id: 'top-greyboard-a', name: 'Top greyboard A', kind: 'greyboard',
            width: w, height, segments: [...cut, ...folds], outline,
            panels: [
                { id: 'top-greyboard-a-panel', name: 'Top greyboard A', polygon: rectPts(0, flap, w, mainH) },
                { id: 'top-greyboard-a-flap', name: 'Top greyboard A snap flap',
                    polygon: rectPts(0, 0, w, flap), holes,
                    hinge: { a: pt(0, flap), b: pt(w, flap) },
                    parentId: 'top-greyboard-a-panel', foldAngle: 90 },
            ] });
    }

    // --- 8 top greyboard B: 3-panel strap ---
    {
        const side = W - 2 * t - 12.5, mid = L - 2 * t - 3.5;
        const width = 2 * side + mid, height = 25;
        const outline = [
            pt(0, height), pt(side - 5, height), pt(side, height - 1),
            pt(side + mid, height - 1), pt(side + mid + 5, height),
            pt(width, height), pt(width, 0), pt(0, 0),
        ];
        const folds = [seg(pt(side + mid, height - 1), pt(side + mid, 0)),
            seg(pt(side, 0), pt(side, height - 1))];
        pieces.push({ id: 'top-greyboard-b', name: 'Top greyboard B', kind: 'greyboard',
            width, height, segments: [...poly('cut', outline), ...folds], outline,
            // Interior support strap (cf. asm-interior-support): its
            // visible face is the box inside, like top-facepaper-b.
            panels: [side, mid, side].map((w, i) => ({
                id: `top-greyboard-b-panel-${i + 1}`, name: 'Top greyboard B', side: 'inside' as const,
                polygon: rectPts(i === 0 ? 0 : i === 1 ? side : side + mid, 0, w, height),
                hinge: i === 0 ? undefined
                    : { a: pt(i === 1 ? side : side + mid, 0), b: pt(i === 1 ? side : side + mid, height - 1) },
                parentId: i === 0 ? undefined : `top-greyboard-b-panel-${i}`,
                foldAngle: i === 0 ? 0 : 90,
            })) });
    }
    // Panel fill must follow the cut outline, not the panel rectangle:
    // clip every panel polygon to its piece outline (hinges, ids, holes
    // and all cut/crease/bleed segments unchanged).
    for (const q of pieces)
        q.panels = q.panels.map((pan) => ({ ...pan, polygon: panelInsideCut(q.outline, pan.polygon) }));
    return pieces;
}

/** Parametric piece sizes (mm). Every dimension is a formula of L/W/H/t. */
export function pieceSizes362110(p: SnapCover362110Params) {
    if (![p.length, p.width, p.depth, p.thickness].every(Number.isFinite))
        throw new RangeError(`362110: non-finite input ${JSON.stringify(p)}`);
    const dims = clampDims362110(p.length, p.width, p.depth);
    const { length: L, width: W, depth: H } = dims;
    const tMax = thicknessMax362110(L, W, H);
    const t = clamp(p.thickness, SNAP_COVER_362110.thicknessRange.min, tMax);
    const built = buildPieces(L, W, H, t);
    const sizes: Record<string, { width: number; height: number }> = {};
    for (const q of built) sizes[q.id] = { width: r3(q.width), height: r3(q.height) };
    const inner = { length: L - 2 * t, width: W - 2 * t, depth: H - 2 * t };
    const outer = { length: L + 0.3, width: W + 0.3, depth: H + 0.3 };
    return { t, tMax, dims, inner, outer, sizes, built };
}

/**
 * Synthetic assembled-3D net (assemblyDieline), pattern of rigid
 * 36101111: the 8 real pieces above are separate roots on the combined
 * sheet, so the editor 3D preview folds this connected net instead.
 * It is NOT a Pacdora piece and changes no 2D cut/crease/bleed/overall.
 * Editor y-down; foldAngle positive folds toward the parent's inside
 * (rotation about the hinge axis a->b).
 *
 * The snap cover is a lift-off cap, not a hinged lid, so it is modelled
 * as a pre-formed cap lowered over the body: front/side straps fold
 * down around the cover top while it is still open (stage 0.57-0.72),
 * then the formed cap swings over the body last (0.74-0.92). The only
 * connection to the body is a narrow previewHidden connector strap
 * (0.3 tall, ~32% of L wide) continuing the back wall, so no
 * full-width hinge line shows; the tree model cannot translate a
 * separate cap straight down, so the swing arc is the closest it
 * allows. The back strap folds in sync with the cover swing (same
 * stage), which keeps it vertical and outside the back wall
 * throughout instead of sweeping through it; at fully open it lies
 * against the back wall's top strip.
 *
 * Closed geometry: cover top footprint (L+0.3)x(W+0.3) at z=H+0.3
 * (base plane = outer bottom), straps in planes 0.15 outside every
 * wall, so the closed bbox is exactly the Pacdora outer
 * (L+0.3)x(W+0.3)x(H+0.3). Strap depths/widths from the real pieces:
 * front strap = top-facepaper-A flap (depth 15+t+29.05, width
 * L-2t-1.5) with its centre notch (half 8.392/5.392, depths
 * 22.3/25.3/31.8 from the free edge, diagonal lower corners) and
 * 11x6 slots at centre +/-14, 6.5-12.5 below the cover top; side
 * straps = A side wraps (depth 18+t, length W-2t-1.5); back strap =
 * A/B top flap (depth 26, width L-2t-1.5). Depths clamp to H-6 and
 * notch/slots clamp/omit on narrow sizes so polygons stay valid.
 * Interior support panel hinged off the front wall's top edge folds
 * in under the cover (92, slight drop so it is not coplanar).
 * foldStage: body, support, cap straps pre-form, cap lowers.
 * NOT Pacdora-3D-verified: cap presentation inferred from pieces.
 */
function assembly362110(
    L: number, W: number, H: number, t: number,
    inner: { length: number; width: number; depth: number },
    outer: { length: number; width: number; depth: number },
): DielineResult {
    const off = 0.15; // strap plane clearance outside each wall
    const topGap = 0.3; // cover top above wall tops; bbox height = H+0.3
    const frontStrap = clamp(15 + t + 29.05, 12, Math.max(12, H - 6));
    const backStrap = clamp(26, 10, Math.max(10, H - 6));
    const sideStrap = clamp(18 + t, 10, Math.max(10, H - 6));
    const strapW = Math.max(10, L - 2 * t - 1.5);
    const sideLen = Math.max(10, W - 2 * t - 1.5);
    const connW = Math.min(L, clamp(L * 0.32, 20, 48));
    // Net origin: base top-left, placed so every panel stays >= 0.
    const x0 = Math.max(H, off + sideStrap);
    const y0 = H + W + topGap + off + frontStrap;
    const hingeY = y0 - H - topGap; // connector top edge / cover hinge line
    const coverBackY = hingeY + off;
    const coverFrontY = hingeY - (W + off);
    const cx = x0 + L / 2;
    const fx0 = cx - strapW / 2, fx1 = cx + strapW / 2;
    const sideInsetY = (W + 2 * off - sideLen) / 2;
    // Front strap outline with the snap notch in its free edge.
    const freeY = coverFrontY - frontStrap;
    const nHalf = Math.min(8.392, strapW / 2 - 2);
    const nIn = Math.max(0, nHalf - 3);
    const notchScale = Math.min(1, Math.max(0, (frontStrap - 14) / 31.8));
    const n1 = 22.3 * notchScale, n2 = 25.3 * notchScale, n3 = 31.8 * notchScale;
    const diag = Math.min(12.586, Math.max(0, strapW / 2 - nHalf - 2));
    const diagY = freeY + Math.min(15, frontStrap / 2);
    // Positive winding like every other assembly panel (the order
    // below is the reverse of the outline traversal, which read
    // inside-out against side:'outside').
    const frontPolygon: Pt[] = [
        pt(fx0, coverFrontY), pt(fx0, diagY), pt(fx0 + diag, freeY),
        pt(cx - nHalf, freeY), pt(cx - nHalf, freeY + n1),
        pt(cx - nIn, freeY + n2), pt(cx - nIn, freeY + n3),
        pt(cx + nIn, freeY + n3), pt(cx + nIn, freeY + n2),
        pt(cx + nHalf, freeY + n1), pt(cx + nHalf, freeY),
        pt(fx1 - diag, freeY), pt(fx1, diagY), pt(fx1, coverFrontY),
    ];
    const holeOff = clamp(strapW / 2 - 5.5 - 2, 0, 14);
    const frontHoles = holeOff - 5.5 > nIn + 0.5 && frontStrap >= 20
        ? [-holeOff, holeOff].map((d) => rectPts(cx + d - 5.5, coverFrontY - 12.5, 11, 6))
        : undefined;
    const panels: Panel[] = [
        { id: 'asm-base', name: 'Base', polygon: rectPts(x0, y0, L, W),
            foldAngle: 0, side: 'outside' },
        { id: 'asm-wall-front', name: 'Front wall',
            polygon: rectPts(x0, y0 + W, L, H), parentId: 'asm-base',
            hinge: { a: pt(x0, y0 + W), b: pt(x0 + L, y0 + W) },
            foldAngle: 90, foldStage: [0, 0.4], side: 'outside' },
        { id: 'asm-wall-back', name: 'Back wall',
            polygon: rectPts(x0, y0 - H, L, H), parentId: 'asm-base',
            hinge: { a: pt(x0 + L, y0), b: pt(x0, y0) },
            foldAngle: 90, foldStage: [0, 0.4], side: 'outside' },
        { id: 'asm-wall-left', name: 'Left wall',
            polygon: rectPts(x0 - H, y0, H, W), parentId: 'asm-base',
            hinge: { a: pt(x0, y0), b: pt(x0, y0 + W) },
            foldAngle: 90, foldStage: [0, 0.4], side: 'outside' },
        { id: 'asm-wall-right', name: 'Right wall',
            polygon: rectPts(x0 + L, y0, H, W), parentId: 'asm-base',
            hinge: { a: pt(x0 + L, y0 + W), b: pt(x0 + L, y0) },
            foldAngle: 90, foldStage: [0, 0.4], side: 'outside' },
        { id: 'asm-interior-support', name: 'Interior support panel',
            polygon: rectPts(x0 + (L - strapW) / 2, y0 + W + H, strapW, sideLen),
            parentId: 'asm-wall-front',
            hinge: { a: pt(x0 + (L - strapW) / 2, y0 + W + H),
                b: pt(x0 + (L + strapW) / 2, y0 + W + H) },
            foldAngle: 92, foldStage: [0.42, 0.55], side: 'inside' },
        { id: 'asm-cover-connector', name: 'Snap cover connector',
            polygon: rectPts(cx - connW / 2, hingeY, connW, topGap),
            parentId: 'asm-wall-back',
            hinge: { a: pt(cx + connW / 2, y0 - H), b: pt(cx - connW / 2, y0 - H) },
            foldAngle: 0, foldStage: [0, 0.4], side: 'outside',
            previewHidden: true },
        { id: 'asm-cover-top', name: 'Snap cover top',
            polygon: rectPts(x0 - off, coverFrontY, L + 2 * off, W + 2 * off),
            parentId: 'asm-cover-connector',
            hinge: { a: pt(cx + connW / 2, hingeY), b: pt(cx - connW / 2, hingeY) },
            foldAngle: 90, foldStage: [0.74, 0.92], side: 'outside' },
        { id: 'asm-cover-front-strap', name: 'Snap cover front strap',
            polygon: frontPolygon,
            parentId: 'asm-cover-top',
            hinge: { a: pt(fx1, coverFrontY), b: pt(fx0, coverFrontY) },
            foldAngle: 90, foldStage: [0.57, 0.72], side: 'outside',
            holes: frontHoles },
        { id: 'asm-cover-left-strap', name: 'Snap cover left strap',
            polygon: rectPts(x0 - off - sideStrap, coverFrontY + sideInsetY,
                sideStrap, sideLen),
            parentId: 'asm-cover-top',
            hinge: { a: pt(x0 - off, coverFrontY + sideInsetY),
                b: pt(x0 - off, coverFrontY + sideInsetY + sideLen) },
            foldAngle: 90, foldStage: [0.57, 0.72], side: 'outside' },
        { id: 'asm-cover-right-strap', name: 'Snap cover right strap',
            polygon: rectPts(x0 + L + off, coverFrontY + sideInsetY,
                sideStrap, sideLen),
            parentId: 'asm-cover-top',
            hinge: { a: pt(x0 + L + off, coverFrontY + sideInsetY + sideLen),
                b: pt(x0 + L + off, coverFrontY + sideInsetY) },
            foldAngle: 90, foldStage: [0.57, 0.72], side: 'outside' },
        { id: 'asm-cover-back-strap', name: 'Snap cover back strap',
            polygon: rectPts(fx0, coverBackY, strapW, backStrap),
            parentId: 'asm-cover-top',
            hinge: { a: pt(fx0, coverBackY), b: pt(fx1, coverBackY) },
            foldAngle: 90, foldStage: [0.74, 0.92], side: 'outside' },
    ];
    const visible = panels.filter((p) => !p.previewHidden);
    const outline = (polyPts: Pt[]) =>
        polyPts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('') + 'Z';
    const xs = visible.flatMap((p) => p.polygon.map((v) => v.x));
    const ys = visible.flatMap((p) => p.polygon.map((v) => v.y));
    return {
        panels,
        cutPath: visible.map((p) => outline(p.polygon)).join(''),
        creasePaths: visible.filter((p) => p.hinge)
            .map((p) => `M${p.hinge!.a.x} ${p.hinge!.a.y}L${p.hinge!.b.x} ${p.hinge!.b.y}`),
        bleedPath: '', safePath: safePathFor(visible), bleed: 0,
        overallSize: {
            width: r3(Math.max(...xs) - Math.min(...xs)),
            height: r3(Math.max(...ys) - Math.min(...ys)),
        },
        sizes: {
            inner: { length: r3(inner.length), width: r3(inner.width), depth: r3(inner.depth) },
            knife: { length: L, width: W, depth: H },
            outer: { length: r3(outer.length), width: r3(outer.width), depth: r3(outer.depth) },
            foldOffset: 0,
        },
    };
}

export function generateSnapCover362110Dieline(params: BoxParams): DielineResult {
    // Unit conversion: every consumed field is in the box's unit and
    // converted here — length/width/depth and board thickness
    // (rigid.boardThickness, else thickness). The other rigid fields
    // (turnIn/lidDepth/lidClearance/shoulderHeight/magnet/ribbonPull)
    // and flapSizes are NOT consumed: turn-ins/flaps are fixed DXF
    // constants and this model has no flap details, so they need no
    // conversion (wire them through toMm if that ever changes).
    // Round the inch product to 6dp so float dust cannot flip an
    // output rounding boundary or leak into the unrounded knife size.
    const toMm = (v: number) => (params.unit === 'in' ? Math.round(v * 25.4 * 1e6) / 1e6 : v);
    const p: SnapCover362110Params = {
        length: toMm(params.length), width: toMm(params.width),
        depth: toMm(params.depth),
        thickness: toMm(params.rigid?.boardThickness ?? params.thickness),
    };
    const s = pieceSizes362110(p);
    const { length: L, width: W, depth: H } = s.dims;
    const gapX = SNAP_COVER_362110.sheetGapX, gapY = SNAP_COVER_362110.sheetGapY;
    const B = SNAP_COVER_362110.bleed;
    // Pacdora canvas layout: 4 columns x 2 rows, full-name label above
    // each piece (row-major). Local piece geometry/partPaths unchanged;
    // only placement, order and display names follow the canvas.
    const layout: { id: string; name: string }[] = [
        { id: 'bottom-greyboard', name: 'Bottom - Hard board paper of exterior box' },
        { id: 'main-greyboard', name: 'Hard board paper of exterior box' },
        { id: 'bottom-facepaper', name: 'Bottom - Wrapping paper of exterior box' },
        { id: 'main-facepaper', name: 'Wrapping paper of exterior box' },
        { id: 'top-greyboard-a', name: 'Hard board paper of cover box' },
        { id: 'top-facepaper-a', name: 'Outside - Wrapping paper of cover box' },
        { id: 'top-facepaper-b', name: 'Inside - Wrapping paper of cover box' },
        { id: 'top-greyboard-b', name: 'Interior support board' },
    ];
    const byId = new Map(s.built.map((q) => [q.id, q]));
    const placed = layout.map((cell, i) => ({ ...cell, q: byId.get(cell.id)!, col: i % 4, row: Math.floor(i / 4) }));
    const colW = [0, 1, 2, 3].map((c) => Math.max(...placed.filter((x) => x.col === c).map((x) => x.q.width)));
    const rowH = [0, 1].map((r) => Math.max(...placed.filter((x) => x.row === r).map((x) => x.q.height)));
    const colX = colW.map((_, c) => colW.slice(0, c).reduce((a, w) => a + w + gapX, 0));
    const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((a, h) => a + h + gapY, 0));
    const gridW = colX[3] + colW[3], gridH = rowY[1] + rowH[1];
    // Bleed margins from actual bleed extents (main facepaper bleed
    // reaches 3.097 left of cut); top margin also leaves room for the
    // row-1 labels above their pieces.
    let bleedMinX = 0, bleedMaxX = gridW, bleedMinY = 0, bleedMaxY = gridH;
    for (const x of placed) for (const g of x.q.segments) {
        if (g.layer !== 'bleed') continue;
        for (const v of [g.a, g.b]) {
            bleedMinX = Math.min(bleedMinX, colX[x.col] + v.x);
            bleedMaxX = Math.max(bleedMaxX, colX[x.col] + v.x);
            const yDown = rowY[x.row] + (x.q.height - v.y);
            bleedMinY = Math.min(bleedMinY, yDown);
            bleedMaxY = Math.max(bleedMaxY, yDown);
        }
    }
    const marginL = Math.max(B, -bleedMinX), marginR = Math.max(B, bleedMaxX - gridW);
    const marginT = Math.max(B, -bleedMinY, 14), marginB = Math.max(B, bleedMaxY - gridH);
    const pieces: Piece362110[] = [];
    const panels: Panel[] = [];
    const pathFor = (segs: Segment362110[], ox: number, oy: number, qh: number, close: boolean,
        map: (x: number, y: number) => Pt = (x, y) => ({ x: r3(ox + x), y: r3(oy + qh - y) })) => {
        let d = '', cur: Pt | null = null;
        for (const g of segs) {
            const a = map(g.a.x, g.a.y);
            const b = map(g.b.x, g.b.y);
            if (!cur || Math.abs(cur.x - a.x) > 0.001 || Math.abs(cur.y - a.y) > 0.001) {
                if (cur && close) d += 'Z';
                d += `M${a.x} ${a.y}`;
            }
            if (g.kind === 'arc' && g.center && g.r) {
                const c = map(g.center.x, g.center.y);
                const va = { x: a.x - c.x, y: a.y - c.y }, vb = { x: b.x - c.x, y: b.y - c.y };
                const sweep = va.x * vb.y - va.y * vb.x > 0 ? 1 : 0;
                d += `A${g.r} ${g.r} 0 0 ${sweep} ${b.x} ${b.y}`;
            } else d += `L${b.x} ${b.y}`;
            cur = b;
        }
        if (cur && close) d += 'Z';
        return d;
    };
    let cutPath = '', bleedPath = '';
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const creasePaths: string[] = [];
    for (const x of placed) {
        const q = x.q, ox = marginL + colX[x.col], oy = marginT + rowY[x.row];
        const by = (layer: Segment362110['layer']) => q.segments.filter((g) => g.layer === layer);
        const sum = (layer: Segment362110['layer']) =>
            r3(by(layer).reduce((a, g) => a + g.length, 0));
        pieces.push({
            id: q.id, name: x.name, kind: q.kind,
            x: r3(ox), y: r3(oy), width: r3(q.width), height: r3(q.height),
            cutLength: sum('cut'), foldLength: sum('fold'), bleedLength: sum('bleed'),
            cutCount: by('cut').length, foldCount: by('fold').length,
            bleedCount: by('bleed').length, segments: q.segments,
        });
        cutPath += pathFor(by('cut'), ox, oy, q.height, true);
        bleedPath += pathFor(by('bleed'), ox, oy, q.height, true);
        for (const g of by('fold')) creasePaths.push(pathFor([g], ox, oy, q.height, false));
        const local = (lx: number, ly: number): Pt => ({ x: r3(lx), y: r3(q.height - ly) });
        partPaths[q.id] = {
            cutPath: pathFor(by('cut'), ox, oy, q.height, true, local),
            creasePaths: by('fold').map((g) => pathFor([g], ox, oy, q.height, false, local)),
            bleedPath: pathFor(by('bleed'), ox, oy, q.height, true, local),
        };
        for (const pan of q.panels) {
            const map = (v: Pt): Pt => ({ x: r3(ox + v.x), y: r3(oy + q.height - v.y) });
            panels.push({
                id: pan.id, name: pan.name, part: q.id as DesignPartKey,
                polygon: pan.polygon.map(map).reverse(),
                hinge: pan.hinge ? { a: map(pan.hinge.b), b: map(pan.hinge.a) } : undefined,
                parentId: pan.parentId, foldAngle: pan.foldAngle ?? 0,
                side: pan.side ?? 'outside',
                holes: pan.holes?.map((h) => h.map(map).reverse()),
            });
        }
    }
    return {
        panels, cutPath, creasePaths, bleedPath, bleed: B, dxfBleed: true, safePath: safePathFor(panels),
        overallSize: {
            width: r3(gridW + marginL + marginR),
            height: r3(gridH + marginT + marginB),
        },
        combinedSheet: true,
        parts: pieces.map((q) => q.id),
        partPaths,
        editorStack: pieces.map((q) => ({
            part: q.id, x: q.x, y: q.y, width: q.width, height: q.height })),
        sheetLabels: pieces.map((q) => ({
            text: q.name, x: q.x, y: Math.max(q.y - 4, 12), width: q.width })),
        chipboard: pieces.filter((q) => q.kind === 'greyboard')
            .map((q) => ({ part: q.id as DesignPartKey, name: q.name,
                width: q.width, height: q.height, quantity: 1 })),
        sizes: {
            inner: { length: r3(s.inner.length), width: r3(s.inner.width), depth: r3(s.inner.depth) },
            knife: { length: L, width: W, depth: H },
            outer: { length: r3(s.outer.length), width: r3(s.outer.width), depth: r3(s.outer.depth) },
            foldOffset: 0,
        },
        assemblyDieline: assembly362110(L, W, H, s.t, s.inner, s.outer),
    };
}
