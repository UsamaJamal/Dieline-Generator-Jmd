import { offset, polygonsToPath } from '../geometry';
import type { BoxParams, DesignPartKey, DielineResult, Panel, Pt, SheetLabel } from '@/types/design';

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
 * Pacdora 360091 "book luxury box" — project adapter (rigid, 12 pieces /
 * 8 groups). Core geometry below is the DXF-verified cloud generator
 * (book_box_luxury_box_208.6_158.6_44.3_mm.dxf, manufacture
 * 208.6x158.6x44.3, t2; segment-for-segment at default, 410 segments,
 * 2 near-zero DXF fold artefacts omitted). Piece order/names follow DXF
 * order; bottom vs top wrap labelling is order-based, not editor-verified.
 *
 * Adapter: pieces are laid out in Pacdora's canvas arrangement
 * (2 columns x 5 rows, 90mm gaps, full-name label above each cell's
 * left edge): bottom hard | bottom wrap; top hard | top wrap;
 * frame-hard strips side by side under one label | liner-1;
 * frame-wrap strips side by side under one label | liner-2;
 * inside connection | outside connection. The DXF's 12 pieces
 * include liner-1/2 (large tray liners, L+2H x W+2H, no bleed),
 * which Pacdora's canvas does not list among its 10 labelled
 * pieces; they sit in the right column of the two frame rows so
 * no piece is lost. Each piece is flipped from DXF y-up to
 * editor y-down (y' = pieceHeight - y; arc sweep inverted). Bleed 3mm only where the DXF has a bleeds
 * layer (wraps, hard boards, frame wraps, connections); liner-1/2 and
 * frame-hard-1/2 have NO bleed. partPaths carry each piece at its local
 * origin (y-down) for single-part export.
 *
 * Info (sweep formulas): inner (L-4t-0.6)x(W-4t-0.6)x(2H-2t-0.3),
 * knife/manufacture LxWxH, outer (L+0.3)x(W+0.3)x(2H+0.6), H = per-half
 * depth, greyboard t clamped 0.5-tMax(L,W,H) (see thicknessMax360091). Default inner 200x150x84.3, outer
 * 208.9x158.9x89.2 — exact.
 *
 * NOT CHECKED: piece geometry at other L/W/H/t (single DXF; clearances
 * held constant, only t-band/notch/r=t scale; spine-side wrap offsets
 * are wall+band-relative so they stay aligned with the band creases
 * when H/t change), size limits/clamps,
 * materials/greyed options, custom-thickness stepping, flap details
 * (none inspected — hide tab until confirmed), 3D assembly vs Pacdora
 * (assemblyDieline below is a synthetic book net for preview only —
 * 180° spine hinge, open flat behind / closed over the tray — not
 * Pacdora-verified; the 12 flat piece panels above stay
 * foldAngle 0), SVG/PDF/DXF export. Canvas arrangement now
 * follows Pacdora (see adapter note; liner placement is ours).
 * chipboard[] is omitted
 * (populate from partPaths extents if the factory cutting list is
 * wanted). Panel.part is set per piece and editorStack lists the
 * placed pieces in visual order, so the inside view can mirror
 * each piece/label to its own position; inside-facing pieces
 * (frame wraps, inside connection, liners) carry side:'inside'.
 */

export interface BookLuxury360091Params {
    length: number; width: number; depth: number; // manufacture L/W/H (H = per half)
    thickness?: number; // greyboard t, clamped 0.5-thicknessMax360091(L,W,H)
}
export type Seg360091 =
    | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
    | { type: 'arc'; cx: number; cy: number; r: number; start: number; end: number };
export interface Piece360091 {
    id: string; label: string; group: string;
    kind: 'wrap' | 'hard' | 'frame-wrap' | 'connection' | 'liner' | 'frame-hard';
    width: number; height: number; // cut extent mm
    bleed: number; // mm, 0 = no bleed layer in DXF
    cutSegments: Seg360091[]; creaseSegments: Seg360091[]; bleedSegments: Seg360091[];
    cutLength: number; creaseLength: number; bleedLength: number;
    cutPath: string; creasePaths: string[]; bleedPath: string;
}
export interface Dieline360091 {
    style: 'book-luxury-360091';
    manufacture: { length: number; width: number; depth: number };
    thickness: number;
    sizes: {
        inner: { length: number; width: number; depth: number };
        manufacture: { length: number; width: number; depth: number };
        outer: { length: number; width: number; depth: number };
    };
    pieces: Piece360091[]; // 12 pieces, 8 groups
    groups: string[];
}
const f = (v: number) => Math.round(v * 1000) / 1000;
const ln = (x1: number, y1: number, x2: number, y2: number): Seg360091 =>
    ({ type: 'line', x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2) });
const arc = (cx: number, cy: number, r: number, start: number, end: number): Seg360091 =>
    ({ type: 'arc', cx: f(cx), cy: f(cy), r: f(r), start: f(start), end: f(end) });
const segLen = (s: Seg360091) => s.type === 'line'
    ? Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
    : s.r * (Math.PI / 180) * ((((s.end - s.start) % 360) + 360) % 360);
const totalLen = (segs: Seg360091[]) => f(segs.reduce((a, s) => a + segLen(s), 0));
function segPath(s: Seg360091): string {
    if (s.type === 'line') return `M${s.x1} ${s.y1}L${s.x2} ${s.y2}`;
    const p = (deg: number) => [f(s.cx + s.r * Math.cos(deg * Math.PI / 180)),
        f(s.cy + s.r * Math.sin(deg * Math.PI / 180))];
    const [x1, y1] = p(s.start), [x2, y2] = p(s.end);
    const sweep = ((s.end - s.start) % 360 + 360) % 360;
    return `M${x1} ${y1}A${s.r} ${s.r} 0 ${sweep > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}
const rectSegs = (x: number, y: number, w: number, h: number): Seg360091[] => [
    ln(x, y + h, x + w, y + h), ln(x + w, y + h, x + w, y),
    ln(x + w, y, x, y), ln(x, y, x, y + h)];
export const BOOK_LUXURY_360091 = {
    model: 360091, name: 'Book luxury box', style: 'book-luxury-360091',
    default: { length: 208.6, width: 158.6, depth: 44.3, thickness: 2 },
    thicknessRange: { min: 0.5, max: 4 },
} as const;

/**
 * Pacdora greyboard thickness cap by size (min always 0.5). Readings:
 * 150x110x30 -> 3, 280x110x30 -> 4, 150x220x30 -> 2, 150x110x70 -> 3,
 * 280x220x70 -> 5, default 208.6x158.6x44.3 -> 4, L150 (W/H default)
 * -> 3, L280 -> 5, W110/W220/H30/H70 one-at-a-time from default -> 4.
 * No single-dimension cap fits (W220 caps at 2 only when W >> L at
 * small H, yet allows 5 at 280x220x70), so the cap is the minimum of
 * a length tier and a height tier, less 1 when width exceeds length
 * by >25%. Tier boundaries are fitted between readings, not probed;
 * discriminating sizes (e.g. 280x220x30, 150x220x70) not checked.
 */
export function thicknessMax360091(length: number, width: number, depth: number): number {
    const byLength = length < 60 ? 1 : length < 100 ? 2 : length < 180 ? 3 : length < 245 ? 4 : 5;
    const byHeight = depth < 25 ? 3 : depth < 37 ? 4 : 5;
    const widePenalty = width > 1.25 * length ? 1 : 0;
    return Math.max(0.5, Math.min(byLength, byHeight) - widePenalty);
}

export function generateBookLuxury360091(p: BookLuxury360091Params): Dieline360091 {
    const L = p.length, W = p.width, H = p.depth;
    const tMax = thicknessMax360091(L, W, H);
    const t = Math.min(tMax, Math.max(0.5, p.thickness ?? 2));
    const band = t + 0.5; // 2.5 fold band at t2
    const inner = { length: f(L - 4 * t - 0.6), width: f(W - 4 * t - 0.6), depth: f(2 * H - 2 * t - 0.3) };
    const outer = { length: f(L + 0.3), width: f(W + 0.3), depth: f(2 * H + 0.6) };

    const piece = (id: string, label: string, group: string, kind: Piece360091['kind'],
        bleed: number, cut: Seg360091[], crease: Seg360091[], bleedSegs: Seg360091[]): Piece360091 => {
        const pts = cut.flatMap((s) => {
            if (s.type === 'line') return [[s.x1, s.y1], [s.x2, s.y2]];
            const sweep = (((s.end - s.start) % 360) + 360) % 360;
            const degs = [s.start, s.end,
                ...[0, 90, 180, 270].filter((d) => (((d - s.start) % 360) + 360) % 360 <= sweep)];
            return degs.map((d) => [s.cx + s.r * Math.cos(d * Math.PI / 180),
                s.cy + s.r * Math.sin(d * Math.PI / 180)]);
        });
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
        return {
            id, label, group, kind, bleed,
            width: f(Math.max(...xs) - Math.min(...xs)),
            height: f(Math.max(...ys) - Math.min(...ys)),
            cutSegments: cut, creaseSegments: crease, bleedSegments: bleedSegs,
            cutLength: totalLen(cut), creaseLength: totalLen(crease), bleedLength: totalLen(bleedSegs),
            cutPath: cut.map(segPath).join(''), creasePaths: crease.map(segPath),
            bleedPath: bleedSegs.map(segPath).join(''),
        };
    };

    // ---- cover wrap (bottom: plain turn-ins; top: +extension panels) ----
    const wrap = (id: string, label: string, extra: boolean): Piece360091 => {
        const cw = L + 0.7, ch = W + 0.7, wall = H + 0.2, spine = 30;
        const wb = wall + band; // 47 at default H44.3/t2; spine-side offsets below are wb-relative, not fixed 45.5/49/64.5
        const ext = H - 2; // 42.3 extension panel (top wrap only)
        const sideOut = extra ? ext + 7 : 20; // beyond wall+band
        const a = wall + band + sideOut, b = a + cw, TW = b + a;
        const yS = spine, yC = spine + ch, yW = yC + wall;
        const yFlap = yW + band, TH = extra ? yFlap + ext + 7 : yW + band + 20;
        const cut: Seg360091[] = [
            ln(a - wb + 1.5, yC - 0.5, a - 0.65, yC - 0.5), ln(a - 0.65, yC - 0.5, a - 0.15, yC),
            ln(a - 0.15, yC, a - 2.65, yC + band), ln(a - 2.65, yC + band, a - 20, yC + band),
            ln(a - 20, yC + band, a - 20, yW), ln(a - 20, yW, a - 2, yW + 2),
            ln(a - 2, yW + 2, a, yW + 0.5), ln(a, yW + 0.5, a, yW + 1),
        ];
        if (extra) cut.push(
            ln(a + 1.5, yFlap, a + 1.5, yFlap + ext), ln(a + 1.5, yFlap + ext, a + 8.5, TH),
            ln(a + 8.5, TH, b - 8.5, TH), ln(b - 8.5, TH, b - 1.5, yFlap + ext),
            ln(b - 1.5, yFlap + ext, b - 1.5, yFlap));
        else cut.push(
            ln(a + 1.5, yFlap, a + 1.5, TH), ln(a + 1.5, TH, b - 1.5, TH),
            ln(b - 1.5, TH, b - 1.5, yFlap));
        cut.push(
            ln(b, yW + 1, b, yW + 0.5), ln(b, yW + 0.5, b + 2, yW + 2),
            ln(b + 2, yW + 2, b + 20, yW), ln(b + 20, yW, b + 20, yC + band),
            ln(b + 20, yC + band, b + 2.65, yC + band), ln(b + 2.65, yC + band, b + 0.15, yC),
            ln(b + 0.15, yC, b + 0.65, yC - 0.5), ln(b + 0.65, yC - 0.5, b + wb - 1.5, yC - 0.5));
        if (extra) cut.push(
            ln(b + wb, yC - t, b + wall + band + ext, yC - t),
            ln(b + wall + band + ext, yC - t, TW, yC - 9), ln(TW, yC - 9, TW, yS + 9),
            ln(TW, yS + 9, b + wall + band + ext, yS + t));
        else cut.push(ln(b + wb, yC - t, TW, yC - t), ln(TW, yC - t, TW, yS + t));
        cut.push(
            ln(extra ? b + wall + band + ext : TW, yS + t, b + wb + 2, yS + t),
            ln(b + wb + 2, yS - t, b + wb + 17.5, yS - t), ln(b + wb + 17.5, yS - t, b + wb + 17.5, 0),
            ln(b + wb + 17.5, 0, b + 20.828, 0), ln(b + 20.828, 0, b + 20.828, 10),
            ln(b + 20.828, 10, b + 1.414, yS - 0.586), ln(b - 1.414, yS - 0.586, b - 20.828, 10),
            ln(b - 20.828, 10, a + 20.828, 10), ln(a + 20.828, 10, a + 1.414, yS - 0.586),
            ln(a - 1.414, yS - 0.586, a - 20.828, 10), ln(a - 20.828, 10, a - 20.828, 0),
            ln(a - 20.828, 0, a - wb - 17.5, 0), ln(a - wb - 17.5, 0, a - wb - 17.5, yS - t),
            ln(a - wb - 17.5, yS - t, a - wb - 2, yS - t));
        if (extra) cut.push(
            ln(a - wb - 2, yS + t, a - wall - band - ext, yS + t),
            ln(a - wall - band - ext, yS + t, 0, yS + 9), ln(0, yS + 9, 0, yC - 9),
            ln(0, yC - 9, a - wall - band - ext, yC - t),
            ln(a - wall - band - ext, yC - t, a - wall - band, yC - t));
        else cut.push(
            ln(a - wb - 2, yS + t, 0, yS + t), ln(0, yS + t, 0, yC - t),
            ln(0, yC - t, a - wall - band, yC - t));
        cut.push(
            ln(a, yW, a, yW + 0.5), ln(b, yW, b, yW + 0.5),
            arc(a - wb + 1.5, yC - t, 1.5, 90, 180), arc(a + 1.5, yW + 1, 1.5, 90, 180),
            arc(b - 1.5, yW + 1, 1.5, 0, 90), arc(b + wb - 1.5, yC - t, 1.5, 0, 90),
            arc(b + wb + 2, yS, t, 90, 180), arc(b + wb + 2, yS, t, 180, 270),
            arc(b, yS - t, t, 45, 90), arc(b, yS - t, t, 90, 135),
            arc(a, yS - t, t, 45, 90), arc(a, yS - t, t, 90, 135),
            arc(a - wb - 2, yS, t, 270, 360), arc(a - wb - 2, yS, t, 0, 90));
        const crease: Seg360091[] = [ln(a + 1.5, yFlap, b - 1.5, yFlap)];
        if (extra) crease.push(ln(a + 1.5, yFlap + ext, b - 1.5, yFlap + ext));
        crease.push(
            ln(a - 20, yW, a, yW), ln(a, yW, a, yC), ln(a, yW, b, yW),
            ln(b, yC, b, yW), ln(b, yW, b + 20, yW),
            ln(a - wall - band, yC - t, a - wall - band, yS));
        if (extra) crease.push(ln(a - wall - band - ext, yS + t, a - wall - band - ext, yC - t));
        crease.push(
            ln(a - wall, yC - 0.5, a - wall, yS), ln(a, yC, a, yS), ln(a, yC, b, yC),
            ln(b, yS, b, yC), ln(b + wall, yS, b + wall, yC - 0.5));
        if (extra) crease.push(ln(b + wall + band + ext, yC - t, b + wall + band + ext, yS + t));
        crease.push(
            ln(b + wall + band, yS, b + wall + band, yC - t),
            ln(a - wall - band, yS, a - wall - band, 0), ln(a - wall, yS, a - wall, 0),
            ln(a - wall, yS, a, yS), ln(a, yS, b, yS), ln(b, yS, b + wall, yS),
            ln(b + wall, 0, b + wall, yS), ln(b + wall + band, 0, b + wall + band, yS));
        // bleed: DXF simplified 3mm offset (bridges the spine notches)
        const bleedSegs: Seg360091[] = [];
        if (extra) bleedSegs.push(ln(b + 1.5, yFlap + ext + 1.243, b + 1.5, yW + 5.074));
        bleedSegs.push(
            ln(b + 1.5, yW + 5.074, b + 23, yW + 2.685), ln(b + 23, yW + 2.685, b + 23, yC + 2.464),
            ln(b + 23, yC + 2.464, b + wb - 0.06, yC + 2.425), ln(b + wb - 0.06, yC + 2.425, b + wb + 1.902, yC + 1));
        if (extra) bleedSegs.push(
            ln(b + wb + 1.902, yC + 1, TW - 5.757, yC + 1), ln(TW - 5.757, yC + 1, TW + 3, yC - 7.757),
            ln(TW + 3, yC - 7.757, TW + 3, yS + 7.757), ln(TW + 3, yS + 7.757, TW - 5.754, yS - 0.997),
            ln(TW - 5.754, yS - 0.997, b + wb + 20.5, yS - 1.052), ln(b + wb + 20.5, yS - 1.052, b + wb + 20.5, -3));
        else bleedSegs.push(
            ln(b + wb + 1.902, yC + 1, TW + 3, yC + 1), ln(TW + 3, yC + 1, TW + 3, yS - 0.984),
            ln(TW + 3, yS - 0.984, b + wb + 20.5, yS - 0.997), ln(b + wb + 20.5, yS - 0.997, b + wb + 20.5, -3));
        bleedSegs.push(
            ln(b + wb + 20.5, -3, b + 17.828, -3), ln(b + 17.828, -3, b + 17.828, 8.753),
            ln(b + 17.828, 8.753, b, yS - 3.505), ln(b, yS - 3.505, b - 19.59, 7),
            ln(b - 19.59, 7, a + 19.59, 7), ln(a + 19.59, 7, a, yS - 3.505),
            ln(a, yS - 3.505, a - 17.828, 8.753), ln(a - 17.828, 8.753, a - 17.828, -3),
            ln(a - 17.828, -3, a - wb - 20.5, -3));
        if (extra) bleedSegs.push(
            ln(a - wb - 20.5, -3, a - wb - 20.5, yS - 1.052), ln(a - wb - 20.5, yS - 1.052, 5.754, yS - 0.997),
            ln(5.754, yS - 0.997, -3, yS + 7.757), ln(-3, yS + 7.757, -3, yC - 7.757),
            ln(-3, yC - 7.757, 5.757, yC + 1), ln(5.757, yC + 1, a - wb - 1.902, yC + 1));
        else bleedSegs.push(
            ln(a - wb - 20.5, -3, a - wb - 20.5, yS - 0.997), ln(a - wb - 20.5, yS - 0.997, -3, yS - 0.984),
            ln(-3, yS - 0.984, -3, yC + 1), ln(-3, yC + 1, a - wb - 1.902, yC + 1));
        bleedSegs.push(
            ln(a - wb - 1.902, yC + 1, a - wb + 0.06, yC + 2.425), ln(a - wb + 0.06, yC + 2.425, a - 23, yC + 2.464),
            ln(a - 23, yC + 2.464, a - 23, yW + 2.685), ln(a - 23, yW + 2.685, a - 1.5, yW + 5.074));
        if (extra) bleedSegs.push(
            ln(a - 1.5, yW + 5.074, a - 1.5, yFlap + ext + 1.243),
            ln(a - 1.5, yFlap + ext + 1.243, a + 7.257, TH + 3),
            ln(a + 7.257, TH + 3, b - 7.257, TH + 3),
            ln(b - 7.257, TH + 3, b + 1.5, yFlap + ext + 1.243));
        else bleedSegs.push(
            ln(a - 1.5, yW + 5.074, a - 1.5, TH + 3), ln(a - 1.5, TH + 3, b + 1.5, TH + 3),
            ln(b + 1.5, TH + 3, b + 1.5, yW + 5.074));
        return piece(id, label, id, 'wrap', 3, cut, crease, bleedSegs);
    };

    const hardBoard = (id: string, label: string): Piece360091 => {
        const w = L - 7, h = W - 7;
        return piece(id, label, 'hard-board', 'hard', 3,
            rectSegs(0, 0, w, h), [], rectSegs(-3, -3, w + 6, h + 6));
    };

    // ---- frame wrap strip (tabbed / plain) ----
    const frameWrap = (id: string, label: string, tabbed: boolean): Piece360091 => {
        const fh = H + 8, yB = fh + band, TH = yB + 20, yN = fh - t;
        const panel1 = tabbed ? L - 4.5 : L - 4.8, panel2 = W - 5.3, tab = tabbed ? 20 : 0;
        const x1 = tab + panel1, x2 = x1 + panel2, TW = x2 + tab;
        const cut: Seg360091[] = tabbed ? [
            ln(tab, yB, tab, fh), ln(tab + t, yN, tab + t, 0), ln(tab + t, 0, x1 - t, 0),
            ln(x1 - t, 0, x1 - t, yN), ln(x1 + t, yN, x1 + t, 0), ln(x1 + t, 0, x2 - t, 0),
            ln(x2 - t, 0, x2 - t, yN), ln(x2, fh, x2, yB),
            ln(x2, yB, TW, yB + 3.527), ln(TW, yB + 3.527, TW, TH - 3.527),
            ln(TW, TH - 3.527, x2, TH), ln(x2, TH, tab, TH),
            ln(tab, TH, 0, TH - 3.527), ln(0, TH - 3.527, 0, yB + 3.527),
            ln(0, yB + 3.527, tab, yB),
            arc(tab, yN, t, 0, 90), arc(x1, yN, t, 90, 180),
            arc(x1, yN, t, 0, 90), arc(x2, yN, t, 90, 180),
        ] : [
            ln(0, yB, 0, fh), ln(t, yN, t, 0), ln(t, 0, x1 + 0.3 - t, 0),
            ln(x1 + 0.3 - t, 0, x1 + 0.3 - t, yN), ln(x1 + t, yN, x1 + t, 0),
            ln(x1 + t, 0, TW - t, 0), ln(TW - t, 0, TW - t, yN),
            ln(TW, fh, TW, TH), ln(TW, TH, 0, TH), ln(0, TH, 0, yB),
            arc(0, yN, t, 0, 90), arc(x1 + 0.3, yN, t, 90, 180),
            arc(x1, yN + 0.023, t, -0.648, 81.377), arc(TW, yN, t, 90, 180),
        ];
        const crease: Seg360091[] = tabbed ? [
            ln(tab, yB, tab, TH), ln(tab, fh, x1, fh), ln(tab, yB, x1, yB),
            ln(x1, yB, x1, TH), ln(x1, fh, x2, fh), ln(x1, yB, x2, yB), ln(x2, yB, x2, TH),
        ] : [
            ln(0, fh, x1, fh), ln(0, yB, x1, yB), ln(x1, yB, x1, TH),
            ln(x1, fh, TW, fh), ln(x1, yB, TW, yB),
        ];
        const bleedSegs: Seg360091[] = tabbed ? [
            ln(tab - 1.095, yN - 0.799, tab - 3, yN - 0.18), ln(tab - 3, yN - 0.18, tab - 3, fh - 0.017),
            ln(tab - 3, fh - 0.017, -3, yB + 1.009), ln(-3, yB + 1.009, -3, TH - 1.009),
            ln(-3, TH - 1.009, tab - 0.262, TH + 3), ln(tab - 0.262, TH + 3, x2 + 0.262, TH + 3),
            ln(x2 + 0.262, TH + 3, TW + 3, TH - 1.009), ln(TW + 3, TH - 1.009, TW + 3, yB + 1.009),
            ln(TW + 3, yB + 1.009, x2 + 3, fh - 0.017), ln(x2 + 3, fh - 0.017, x2 + 3, yN - 0.18),
            ln(x2 + 3, yN - 0.18, x2 + 1.095, yN - 0.799), ln(x2 + 1.095, yN - 0.799, x2 + 0.994, -3),
            ln(x2 + 0.994, -3, tab - 0.994, -3), ln(tab - 0.994, -3, tab - 1.095, yN - 0.799),
        ] : [
            ln(-1.095, yN - 0.799, -3, yN - 0.18), ln(-3, yN - 0.18, -3, TH + 3),
            ln(-3, TH + 3, TW + 3, TH + 3), ln(TW + 3, TH + 3, TW + 3, yN - 0.18),
            ln(TW + 3, yN - 0.18, TW + 1.095, yN - 0.799), ln(TW + 1.095, yN - 0.799, TW + 0.994, -3),
            ln(TW + 0.994, -3, -0.994, -3), ln(-0.994, -3, -1.095, yN - 0.799),
        ];
        return piece(id, label, 'frame-wrap', 'frame-wrap', 3, cut, crease, bleedSegs);
    };

    // Connection papers: Pacdora canvas inspection (L150/280, W110/220)
    // leaves both pieces unchanged when L or W changes; only H moves
    // their height, width fixed. Widths are therefore the default-DXF
    // values (208.6-4.5 / 208.6-0.5), NOT L-relative.
    const insideConnection = (): Piece360091 => {
        const w = 204.1, yTop = 25 + (H - 2.5), h = yTop + 7;
        const cut = [
            ln(0, 22.25, 0, yTop), ln(0, yTop, 7, h), ln(7, h, w - 7, h),
            ln(w - 7, h, w, yTop), ln(w, yTop, w, 0), ln(w, 0, 0, 0),
            ln(0, 0, 0, 19.5), ln(0, 19.5, 0, 22.25)];
        const crease = [yTop, 25, 22.25, 19.5].map((y) => ln(0, y, w, y));
        const bleedSegs = [
            ln(w + 3, yTop + 1.243, w + 3, -3), ln(w + 3, -3, -3, -3),
            ln(-3, -3, -3, yTop + 1.243), ln(-3, yTop + 1.243, 5.757, h + 3),
            ln(5.757, h + 3, w - 5.757, h + 3), ln(w - 5.757, h + 3, w + 3, yTop + 1.243)];
        return piece('inside-connection', 'Inside connection', 'inside-connection',
            'connection', 3, cut, crease, bleedSegs);
    };
    const outsideConnection = (): Piece360091 => {
        const w = 208.1, h = 2 * (H - 0.5);
        const cut = [ln(0, h / 2, 0, h), ln(0, h, w, h), ln(w, h, w, 0),
            ln(w, 0, 0, 0), ln(0, 0, 0, h / 2)];
        return piece('outside-connection', 'Outside connection', 'outside-connection',
            'connection', 3, cut, [ln(0, h / 2, w, h / 2)], rectSegs(-3, -3, w + 6, h + 6));
    };
    const liner = (id: string, label: string): Piece360091 => {
        const w = L + 2 * H, h = W + 2 * H, c = H / 2, slit = H - 8;
        const cut: Seg360091[] = [
            ln(c, h, w - c, h), ln(w - c, h, w, h - c), ln(w, h - c, w, c),
            ln(w, c, w - c, 0), ln(w - c, 0, c, 0), ln(c, 0, 0, c),
            ln(0, c, 0, h - c), ln(0, h - c, c, h)];
        for (const x of [H, H + L]) for (const y of [H, H + W]) {
            const sy = y === H ? -1 : 1, sx = x === H ? -1 : 1;
            cut.push(ln(x, y, x, y + sy * slit), ln(x, y + sy * (slit + 4), x, y + sy * H),
                ln(x, y, x + sx * slit, y), ln(x + sx * (slit + 4), y, x + sx * H, y));
        }
        const crease = [ln(H, H + W, H, H), ln(H, H + W, H + L, H + W),
            ln(H + L, H + W, H + L, H), ln(H, H, H + L, H)];
        return piece(id, label, 'liner', 'liner', 0, cut, crease, []);
    };
    const frameHard = (id: string, label: string, mirror: boolean): Piece360091 => {
        const fh = H + 8, q = fh / 4, panel1 = L - 4.8, TW = panel1 + (W - 4.8);
        const cut: Seg360091[] = mirror ? [
            ln(t, fh, panel1, fh), ln(panel1, fh, TW - t, fh), ln(TW - t, fh, TW - t, 3 * q),
            ln(TW - t, 3 * q, TW, 3 * q), ln(TW, 3 * q, TW, q), ln(TW, q, TW - t, q),
            ln(TW - t, q, TW - t, 0), ln(TW - t, 0, t, 0), ln(t, 0, t, q),
            ln(t, q, 0, q), ln(0, q, 0, 3 * q), ln(0, 3 * q, t, 3 * q), ln(t, 3 * q, t, fh),
        ] : [
            ln(0, fh, panel1, fh), ln(panel1, fh, TW, fh), ln(TW, fh, TW, 3 * q),
            ln(TW, 3 * q, TW - t, 3 * q), ln(TW - t, 3 * q, TW - t, q), ln(TW - t, q, TW, q),
            ln(TW, q, TW, 0), ln(TW, 0, 0, 0), ln(0, 0, 0, q), ln(0, q, t, q),
            ln(t, q, t, 3 * q), ln(t, 3 * q, 0, 3 * q), ln(0, 3 * q, 0, fh),
        ];
        return piece(id, label, 'frame-hard', 'frame-hard', 0,
            cut, [ln(panel1, fh, panel1, 0)], []);
    };

    const pieces: Piece360091[] = [
        wrap('bottom-wrap', 'Bottom wrap', false),
        hardBoard('bottom-hard', 'Bottom hard board'),
        frameWrap('frame-wrap-1', 'Frame wrap 1', true),
        frameWrap('frame-wrap-2', 'Frame wrap 2', false),
        wrap('top-wrap', 'Top wrap', true),
        hardBoard('top-hard', 'Top hard board'),
        insideConnection(), outsideConnection(),
        liner('liner-1', 'Liner 1'), liner('liner-2', 'Liner 2'),
        frameHard('frame-hard-1', 'Frame hard board 1', false),
        frameHard('frame-hard-2', 'Frame hard board 2', true),
    ];
    return {
        style: 'book-luxury-360091',
        manufacture: { length: L, width: W, depth: H }, thickness: t,
        sizes: { inner, manufacture: { length: L, width: W, depth: H }, outer },
        pieces, groups: [...new Set(pieces.map((x) => x.group))],
    };
}

// ---- project adapter: BoxParams -> DielineResult ---------------------------

// Unit conversion: every consumed field is in the box's unit and
// converted here — length/width/depth and board thickness
// (rigid.boardThickness, else thickness). The other rigid fields
// (turnIn/lidDepth/lidClearance/shoulderHeight/magnet/ribbonPull)
// and flapSizes are NOT consumed: turn-ins etc. are fixed DXF
// constants and no flap details were inspected for this model, so
// they need no conversion (wire them through toMm if that changes).
// Round the inch product to 6dp so float dust (208.6mm via inches
// = 208.59999999999997) cannot leak into the unrounded knife size.
const toMm = (v: number, unit: BoxParams['unit']) =>
    (unit === 'in' ? Math.round(v * 25.4 * 1e6) / 1e6 : v);

/** Editor (y-down) SVG path for one piece-local DXF (y-up) segment. */
function editorSegPath(s: Seg360091, pieceHeight: number, dx: number, dy: number): string {
    if (s.type === 'line') {
        return `M${f(s.x1 + dx)} ${f(pieceHeight - s.y1 + dy)}L${f(s.x2 + dx)} ${f(pieceHeight - s.y2 + dy)}`;
    }
    const p = (deg: number): Pt => ({
        x: f(s.cx + s.r * Math.cos((deg * Math.PI) / 180) + dx),
        y: f(pieceHeight - (s.cy + s.r * Math.sin((deg * Math.PI) / 180)) + dy),
    });
    const a = p(s.start), b = p(s.end);
    const sweep = (((s.end - s.start) % 360) + 360) % 360;
    // y-flip reverses arc direction: CCW in DXF y-up is sweep 0 in y-down.
    return `M${a.x} ${a.y}A${s.r} ${s.r} 0 ${sweep > 180 ? 1 : 0} 0 ${b.x} ${b.y}`;
}

/**
 * Synthetic assembled-3D net (preview only; the DXF-exact 2D pieces above
 * are untouched). One connected net, y-down, foldAngle positive = fold
 * toward the inside face, hinge/parentId tree:
 *
 *   bottom base (LxW, root)
 *   ├─ back wall (H+0.3, 90°) ─ outside connection / spine upper half
 *   │    (H+0.3) ─┬─ inside connection (2H-2t-0.3)
 *   │             └─ lid top ((L+0.3)x(W+0.3), 90° to the spine)
 *   │                  ├─ lid front/left/right walls (H, 90°)
 *   │                  └─ lid inner frames (turn-ins, 179°)
 *   ├─ front/left/right walls (H, 90°)
 *   └─ bottom inner frames (turn-ins off front/left/right wall tops,
 *        179°, inside the bottom tray)
 *
 * Book hinge: the spine crease is the top edge of the bottom back wall
 * (z=H+0.3, the mid-spine crease of the outside connection; its lower
 * half is the back wall itself). The cover (spine upper half + lid
 * tray, rigid at 90°) rotates a full 180° about that hinge, driven by
 * the spine panel's foldCurve over foldStage [0, 1]:
 *   spine angle 0 (flat net) -> -180 at progress 0.3, in step with
 *   the back wall rising and the lid top folding 90° (OPEN: spine
 *   folded back down behind the back wall, lid top flat behind the
 *   tray at z=0, level with the base, lid walls rising to z=H — the
 *   lid tray sits on the ground behind the bottom tray, opening up)
 *   -> hold -180 to 0.7 while the lid tray/frames finish forming
 *   -> 0 at 1 (CLOSED: spine coplanar up the back, lid top horizontal
 *   over the tray at z=2H+0.6, lid walls hanging outside the bottom
 *   walls). Mid-close (0.85) the spine is at -90: spine flat behind,
 *   lid top vertical. The inside connection rides the spine with a
 *   synced curve (90° open = lying flat on the lid floor behind;
 *   178° closed = hanging down inside the spine).
 * The 0.6 outer-depth allowance is split back wall / spine (0.3 each)
 * so the open lid floor lands exactly at z=0; the lid footprint
 * enlargement is 0.3 total (0.15/side, 0.3 at the front, spine flush
 * at the back), so the closed bbox is exactly the outer size
 * (L+0.3)x(W+0.3)x(2H+0.6). The inside-connection panel overlaps the
 * lid top in the flat net (it is a separate glued piece in reality);
 * every other panel is disjoint.
 * NOT Pacdora-verified: frame depths and the 0.3 clearances are read
 * from the Info sizes, not a Pacdora 3D view; the 180° hinge, open
 * flat-behind/level pose and closed outer bbox are validated by
 * fold simulation of this net, not against Pacdora's renderer.
 */
export function buildBookLuxury360091Assembly(core: Dieline360091): DielineResult {
    const { length: L, width: W, depth: H } = core.manufacture;
    const t = core.thickness;
    const lidExtra = 0.3; // lid footprint enlargement over the bottom tray (= outer - manufacture)
    const backH = H + 0.3, spineH = H + 0.3; // hinge at z=H+0.3; closed depth 2H+0.6, open lid floor z=0
    const frameH = Math.max(2, H - t - 0.3); // inner frame turn-in depth
    const inset = Math.min(2 * t + 0.3, L / 4, W / 4); // frame inset (inner = L-4t-0.6)
    const connH = Math.max(2, 2 * H - 2 * t - 0.3); // inside connection (= inner depth)

    // Net layout, top (lid front frame) to bottom (bottom front frame).
    const x0 = H + frameH + lidExtra / 2; // base left edge; lid side frame reaches x=0
    const lidX = x0 - lidExtra / 2, lidW = L + lidExtra, lidD = W + lidExtra;
    const yLidFrame = 0;
    const yLidFront = yLidFrame + frameH;
    const yLidTop = yLidFront + H;
    const ySpine = yLidTop + lidD;
    const yBack = ySpine + spineH;
    const yBase = yBack + backH;
    const yFront = yBase + W;
    const yFrontFrame = yFront + H;
    const netHeight = yFrontFrame + frameH;
    const netWidth = lidW + 2 * (H + frameH);

    const rect = (x: number, y: number, w: number, h: number): Pt[] => [
        { x: f(x), y: f(y) }, { x: f(x + w), y: f(y) },
        { x: f(x + w), y: f(y + h) }, { x: f(x), y: f(y + h) },
    ];
    const hingeH = (x: number, y: number, w: number) => ({
        a: { x: f(x), y: f(y) }, b: { x: f(x + w), y: f(y) },
    });
    const hingeV = (x: number, y: number, h: number) => ({
        a: { x: f(x), y: f(y) }, b: { x: f(x), y: f(y + h) },
    });
    const panel = (id: string, name: string, polygon: Pt[],
        parentId: string | undefined, foldAngle: number,
        foldStage: [number, number], hinge?: { a: Pt; b: Pt },
        foldCurve?: Panel['foldCurve'],
        side: Panel['side'] = 'outside'): Panel => ({
        id, name, polygon, parentId, foldAngle, foldStage, hinge, side,
        ...(foldCurve ? { foldCurve, foldCurveEase: 'linear' as const } : {}),
    });
    // Spine/connection curves span the whole animation (foldStage
    // [0, 1], so curve `at` = global progress): open (-180) by 0.3,
    // held to 0.7, closed (0) at 1. Linear so the hinge turns at a
    // constant rate and mid-close (0.85) is exactly -90.
    const spineCurve: Panel['foldCurve'] = [
        { at: 0, angle: 0 }, { at: 0.3, angle: -180 },
        { at: 0.7, angle: -180 }, { at: 1, angle: 0 },
    ];
    const connCurve: Panel['foldCurve'] = [
        { at: 0, angle: 0 }, { at: 0.3, angle: 90 },
        { at: 0.7, angle: 90 }, { at: 1, angle: 178 },
    ];

    const panels: Panel[] = [
        panel('bottom-base', 'Bottom base', rect(x0, yBase, L, W),
            undefined, 0, [0, 0]),
        // Bottom tray walls.
        panel('bottom-back-wall', 'Bottom back wall', rect(x0, yBack, L, backH),
            'bottom-base', 90, [0, 0.3], hingeH(x0, yBase, L)),
        panel('bottom-front-wall', 'Bottom front wall', rect(x0, yFront, L, H),
            'bottom-base', 90, [0, 0.3], hingeH(x0, yFront, L)),
        panel('bottom-left-wall', 'Bottom left wall', rect(x0 - H, yBase, H, W),
            'bottom-base', 90, [0, 0.3], hingeV(x0, yBase, W)),
        panel('bottom-right-wall', 'Bottom right wall', rect(x0 + L, yBase, H, W),
            'bottom-base', 90, [0, 0.3], hingeV(x0 + L, yBase, W)),
        // Bottom inner frames: turn-ins down inside the front/side walls.
        panel('bottom-front-frame', 'Bottom inner frame (front)',
            rect(x0 + inset, yFrontFrame, L - 2 * inset, frameH),
            'bottom-front-wall', 179, [0.15, 0.4],
            hingeH(x0 + inset, yFrontFrame, L - 2 * inset), undefined, 'inside'),
        panel('bottom-left-frame', 'Bottom inner frame (left)',
            rect(x0 - H - frameH, yBase + inset, frameH, W - 2 * inset),
            'bottom-left-wall', 179, [0.15, 0.4],
            hingeV(x0 - H, yBase + inset, W - 2 * inset), undefined, 'inside'),
        panel('bottom-right-frame', 'Bottom inner frame (right)',
            rect(x0 + L + H, yBase + inset, frameH, W - 2 * inset),
            'bottom-right-wall', 179, [0.15, 0.4],
            hingeV(x0 + L + H, yBase + inset, W - 2 * inset), undefined, 'inside'),
        // Book spine (outside connection, upper half): hinged at the top
        // of the back wall; foldCurve swings the cover 180° — flat net
        // -> open flat behind (-180 by 0.3, held to 0.7) -> closed over
        // the tray (0, coplanar up the back).
        panel('outside-connection', 'Outside connection (spine)',
            rect(x0, ySpine, L, spineH),
            'bottom-back-wall', 0, [0, 1], hingeH(x0, yBack, L), spineCurve),
        panel('inside-connection', 'Inside connection',
            rect(x0 + inset, ySpine - connH, L - 2 * inset, connH),
            'outside-connection', 178, [0, 1],
            hingeH(x0 + inset, ySpine, L - 2 * inset), connCurve, 'inside'),
        // Cover tray: lid top stays 90° to the spine (rigid cover); it
        // forms while the spine swings open, walls/frames form in the
        // open pose behind the tray, then the spine curve closes it.
        panel('lid-top', 'Lid top', rect(lidX, yLidTop, lidW, lidD),
            'outside-connection', 90, [0, 0.3], hingeH(x0, ySpine, L)),
        panel('lid-front-wall', 'Lid front wall', rect(lidX, yLidFront, lidW, H),
            'lid-top', 90, [0.3, 0.5], hingeH(lidX, yLidTop, lidW)),
        panel('lid-left-wall', 'Lid left wall', rect(lidX - H, yLidTop, H, lidD),
            'lid-top', 90, [0.3, 0.5], hingeV(lidX, yLidTop, lidD)),
        panel('lid-right-wall', 'Lid right wall', rect(lidX + lidW, yLidTop, H, lidD),
            'lid-top', 90, [0.3, 0.5], hingeV(lidX + lidW, yLidTop, lidD)),
        // Lid inner frames: turn-ins up inside the lid walls.
        panel('lid-front-frame', 'Lid inner frame (front)',
            rect(lidX + inset, yLidFrame, lidW - 2 * inset, frameH),
            'lid-front-wall', 179, [0.5, 0.65],
            hingeH(lidX + inset, yLidFront, lidW - 2 * inset), undefined, 'inside'),
        panel('lid-left-frame', 'Lid inner frame (left)',
            rect(lidX - H - frameH, yLidTop + inset, frameH, lidD - 2 * inset),
            'lid-left-wall', 179, [0.5, 0.65],
            hingeV(lidX - H, yLidTop + inset, lidD - 2 * inset), undefined, 'inside'),
        panel('lid-right-frame', 'Lid inner frame (right)',
            rect(lidX + lidW + H, yLidTop + inset, frameH, lidD - 2 * inset),
            'lid-right-wall', 179, [0.5, 0.65],
            hingeV(lidX + lidW + H, yLidTop + inset, lidD - 2 * inset), undefined, 'inside'),
    ];

    const outline = (poly: Pt[]) =>
        poly.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('') + 'Z';
    return {
        panels,
        cutPath: panels.map((p) => outline(p.polygon)).join(' '),
        creasePaths: panels.filter((p) => p.hinge)
            .map((p) => `M${p.hinge!.a.x} ${p.hinge!.a.y}L${p.hinge!.b.x} ${p.hinge!.b.y}`),
        bleedPath: '', safePath: safePathFor(panels), bleed: 0,
        overallSize: { width: f(netWidth), height: f(netHeight) },
        sizes: {
            inner: core.sizes.inner, knife: core.sizes.manufacture,
            outer: core.sizes.outer, foldOffset: 0,
        },
    };
}

export function generateBookLuxury360091Dieline(params: BoxParams): DielineResult {
    const core = generateBookLuxury360091({
        length: toMm(params.length, params.unit),
        width: toMm(params.width, params.unit),
        depth: toMm(params.depth, params.unit),
        thickness: toMm(params.rigid?.boardThickness ?? params.thickness, params.unit),
    });

    // Pacdora canvas layout: 2 columns x 5 rows, 90mm gaps, one
    // full-name label above each cell's left edge. The frame rows
    // hold their two strips side by side under a single label;
    // liner-1/2 (DXF pieces with no Pacdora canvas label) take the
    // right column of those rows. Piece geometry is unchanged;
    // only placement/list order (row-major) follows the canvas.
    const byId = (id: string) => core.pieces.find((q) => q.id === id)!;
    const rows: { label: string; ids: string[] }[][] = [
        [{ label: 'Hard board paper of bottom box', ids: ['bottom-hard'] },
         { label: 'Wrapping paper of bottom box（outside））', ids: ['bottom-wrap'] }],
        [{ label: 'Hard board paper of top box', ids: ['top-hard'] },
         { label: 'Outside - Wrapping paper of top box', ids: ['top-wrap'] }],
        [{ label: 'Hard board paper of interior frame', ids: ['frame-hard-1', 'frame-hard-2'] },
         { label: 'Liner 1', ids: ['liner-1'] }],
        [{ label: 'wrapping paper of interior frame', ids: ['frame-wrap-1', 'frame-wrap-2'] },
         { label: 'Liner 2', ids: ['liner-2'] }],
        [{ label: 'Inside - Connection paper', ids: ['inside-connection'] },
         { label: 'Outside - Connection paper', ids: ['outside-connection'] }],
    ];
    const GAP = 90, LABEL_H = 16;
    const cellSize = (ids: string[]) => ({
        width: ids.reduce((a, id) => a + byId(id).width, 0) + GAP * (ids.length - 1),
        height: Math.max(...ids.map((id) => byId(id).height)),
    });
    const colWidth = [0, 1].map((c) => Math.max(...rows.map((r) => cellSize(r[c].ids).width)));
    const placed: { piece: Piece360091; x: number; y: number; label: string }[] = [];
    const sheetLabels: SheetLabel[] = [];
    let y = LABEL_H; // first row leaves room for its labels above
    for (const row of rows) {
        const rowHeight = Math.max(...row.map((cell) => cellSize(cell.ids).height));
        row.forEach((cell, c) => {
            const cellX = 3 + (c ? colWidth[0] + GAP : 0); // x inset by 3mm bleed
            sheetLabels.push({
                text: cell.label, x: f(cellX), y: f(y - 6),
                width: f(cellSize(cell.ids).width),
            });
            let px = cellX;
            for (const id of cell.ids) {
                const piece = byId(id);
                placed.push({ piece, x: px, y, label: cell.label });
                px += piece.width + GAP;
            }
        });
        y += rowHeight + GAP;
    }
    const overallSize = { // grid bbox: cut extent + 3mm bleed on the outer edges
        width: f(Math.max(...placed.map(({ piece, x: px }) => px + piece.width)) + 3),
        height: f(Math.max(...placed.map(({ piece, y: py }) => py + piece.height)) + 3),
    };

    // Inside-facing printed pieces: frame wraps line the trays'
    // inner rims, the inside connection lines the spine, liners
    // line the trays. Marking them 'outside' put their artwork on
    // the wrong face and mirrored it in the inside view (cf.
    // snap-cover top-facepaper-b). Wraps/connections outside and
    // the unprinted hard boards stay 'outside'.
    const insidePieces = new Set([
        'frame-wrap-1', 'frame-wrap-2', 'inside-connection', 'liner-1', 'liner-2',
    ]);
    const panels: Panel[] = placed.map(({ piece, x: px, y: py, label }) => ({
        id: piece.id, name: label, foldAngle: 0,
        side: insidePieces.has(piece.id) ? 'inside' : 'outside',
        part: piece.id as DesignPartKey,
        polygon: [
            { x: f(px), y: f(py) }, { x: f(px + piece.width), y: f(py) },
            { x: f(px + piece.width), y: f(py + piece.height) }, { x: f(px), y: f(py + piece.height) },
        ],
    }));
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const cutParts: string[] = [], creasePaths: string[] = [], bleedParts: string[] = [];
    for (const { piece, x: px, y: py } of placed) {
        const local = {
            cutPath: piece.cutSegments.map((s) => editorSegPath(s, piece.height, 0, 0)).join(''),
            creasePaths: piece.creaseSegments.map((s) => editorSegPath(s, piece.height, 0, 0)),
            bleedPath: piece.bleedSegments.map((s) => editorSegPath(s, piece.height, 0, 0)).join(''),
        };
        partPaths[piece.id] = local;
        cutParts.push(piece.cutSegments.map((s) => editorSegPath(s, piece.height, px, py)).join(''));
        creasePaths.push(...piece.creaseSegments.map((s) => editorSegPath(s, piece.height, px, py)));
        if (local.bleedPath) {
            bleedParts.push(piece.bleedSegments.map((s) => editorSegPath(s, piece.height, px, py)).join(''));
        }
    }

    return {
        panels, sheetLabels, partPaths,
        assemblyDieline: buildBookLuxury360091Assembly(core),
        parts: placed.map(({ piece }) => piece.id),
        // Placed pieces in row-major canvas order, matching panels/
        // sheetLabels, so the inside view mirrors each piece and
        // its label to the same mirrored position.
        editorStack: placed.map(({ piece, x: px, y: py }) => ({
            part: piece.id, x: f(px), y: f(py),
            width: piece.width, height: piece.height,
        })),
        combinedSheet: true,
        cutPath: cutParts.join(' '), creasePaths, bleedPath: bleedParts.join(' '),
        safePath: safePathFor(panels), bleed: 3, dxfBleed: true, overallSize,
        sizes: {
            inner: core.sizes.inner, knife: core.sizes.manufacture,
            outer: core.sizes.outer, foldOffset: 0,
        },
    };
}
export default generateBookLuxury360091Dieline;
