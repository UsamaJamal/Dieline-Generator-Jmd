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

/**
 * Pacdora 36018008 "Square perfume box with lid" (rigid, greyboard + wrap).
 *
 * Converted from the cloud copy workspace/newboxes/36018008/generator.mjs,
 * itself built edge-to-edge from Sarim's Pacdora DXF
 * square_perfume_box_with_lid_230_220_60_mm.dxf at the default manufacture
 * size L230 x W220 x H60, board t2 (thickness range 0.5-5, no material
 * selector on Pacdora). DXF layers: cuts (215 LINE + 24 ARC), folds
 * (62 LINE), bleeds (78 LINE, wraps only, 3mm offset); hard pieces have
 * no bleed. Eight pieces in DXF order: bottom wrap, top wrap,
 * left frame wrap (end tabs), right frame wrap (plain), bottom hard,
 * top hard, left frame hard (outer bands), right frame hard (middle
 * band). The DXF has no text labels, so the left/right frame naming is
 * our assignment, not verified against a Pacdora screenshot.
 *
 * Geometry is formulas of L/W/H/t, never a per-size lookup: bottom depth
 * H, top/lid depth 1.5H, wrap centre (L+0.7)x(W+0.7), wrap wall depth+0.3,
 * turn-in 20, fold gap t+0.5, frame height H+10-t. Frame strip LENGTH is
 * W-driven only (Pacdora: changing L 230->180/280 leaves all four frame
 * pieces unchanged; W 220->170/270 moves frame length -/+100; H moves
 * frame width only): hard 2W-4t+7.8 (439.8 at default), left wrap
 * 2W-4t+47.6 incl. end tabs (479.6), right wrap 2W-4t+7.3 (439.3).
 * Both frame panels are W panels — (W+10)-(2t+..) and W-(2t+..) — the
 * +10 keeps the DXF fold position exact at the default (W+10 = L230
 * there); the fold split's movement with W is fitted, not read off a
 * second DXF. Other constants are fitted from ONE DXF size: how each
 * moves with L/W/H/t is NOT range-checked yet (see
 * workspace/newboxes/36018008/README.md "NOT checked"). Do not call done.
 *
 * Info sizes (inspection formulas, exact at default):
 *   inner = (L-4t-0.6) x (W-4t-0.6) x (2.5H-2t+10)  -> 221.4x211.4x156
 *   outer = (L+0.3)  x (W+0.3)  x (2.5H+10.3)       -> 230.3x220.3x160.3
 *   knife/manufacture = L x W x H.
 *
 * Editor layout: combined sheet in Pacdora canvas orientation —
 * 2 columns x 4 rows, hard board left, wrapping paper right, rows
 * bottom / top / left frame / right frame, 90mm gap between cut
 * boxes, inset 3mm so wrap bleed stays on sheet; full Pacdora
 * sheetLabels sit above each piece, left-aligned. Piece-local geometry is the DXF geometry with y flipped
 * (DXF y-up -> editor y-down, origin at the cut bbox top-left);
 * partPaths carry those native local paths (bleed reaching -3), the
 * combined cut/crease/bleed paths are the same segments shifted onto
 * the sheet. Every DXF segment is emitted as its own M..L / M..A
 * subpath (arcs keep their radius; sweep flag flips with the y axis),
 * so segment counts and lengths match the DXF exactly at default
 * (top-wrap bleed joins differ by <=0.0088mm/vertex, as in the source).
 *
 * Wiring note: `parts`, panel `part` and chipboard `part` use the eight
 * piece ids below; DesignPartKey in @/types/design must gain those ids
 * when this style is wired into the project (cast until then). The main
 * panels are one per piece (outline polygon, arcs as chords) for
 * artwork grouping and stay flat (foldAngle 0) so the DXF-exact 2D
 * sheet does not change.
 *
 * 3D: `assemblyDieline` is a separate synthetic net (same pattern as
 * rigid 36101111's preview) whose panel tree folds into the closed
 * box as a lift-off lid, not a hinged one: bottom base + 4 walls
 * (depth H), the two L-shaped inner frames as 4 inset faces (height
 * H+10-t, tops at H+10), then the lid tray (top + 4 walls, depth
 * 1.5H) seated with its rim at H+10.3 so the frame faces show as an
 * exposed rim in the 10.3mm band between the trays. The lid footprint
 * is the outer size (L+0.3) x (W+0.3); the base tray is inset 0.35mm
 * per side, so every lid wall sits 0.35mm outside the base wall below
 * it and the closed extent is exactly the outer size
 * (L+0.3) x (W+0.3) x (2.5H+10.3). There is no visible hinge: the lid
 * hangs off a previewHidden two-link lift arm (see buildAssembly)
 * whose foldCurves raise/lower the formed lid tray vertically over
 * the frame. It is a geometry preview only: no artwork/part mapping.
 * Not yet compared visually against Pacdora's 3D.
 */

export const SQUARE_PERFUME_36018008 = {
    pacdoraId: '36018008',
    name: 'Square perfume box with lid',
    defaults: { length: 230, width: 220, depth: 60, thickness: 2 },
    thicknessRange: { min: 0.5, max: 5 },
    bleed: 3,
    parts: [
        'bottom-hard', 'bottom-wrap', 'top-hard', 'top-wrap',
        'left-frame-hard', 'left-frame-wrap', 'right-frame-hard', 'right-frame-wrap',
    ],
} as const;

/** Fixed features read off the default DXF (movement with size/t not checked). */
const FEATURES = {
    turnIn: 20, // wrap turn-in strip width, all wraps
    bleed: 3, // green bleed offset, wraps only; hard pieces have none
    wrapCentreExtra: 0.7, // wrap centre panel = (L+0.7) x (W+0.7)
    wrapWallExtra: 0.3, // wrap wall = depth + 0.3
    cornerTab: 20, // tray-wrap corner tab width
    slit: 4, // hard tray corner slit: 4 cut / 4 gap / rest
    layoutGap: 90, // DXF stacking gap between cut boxes
} as const;

type Seg =
    | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
    | { type: 'arc'; cx: number; cy: number; r: number; start: number; end: number };

type Piece = {
    id: string;
    label: string;
    kind: 'wrap' | 'hard';
    w: number;
    h: number;
    bleed: number;
    cuts: Seg[];
    folds: Seg[];
    bleeds: Seg[];
    /** Cut outline in piece-local DXF coords (y up), arcs as chords. */
    outline: [number, number][];
};

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const line = (x1: number, y1: number, x2: number, y2: number): Seg =>
    ({ type: 'line', x1: r4(x1), y1: r4(y1), x2: r4(x2), y2: r4(y2) });
const arc = (cx: number, cy: number, r: number, start: number, end: number): Seg =>
    ({ type: 'arc', cx: r4(cx), cy: r4(cy), r, start, end });
const poly = (pts: [number, number][]): Seg[] =>
    pts.map((p, i) => line(p[0], p[1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1]));

// ---- Tray wrap (bottom depth H, top depth 1.5H) ---------------------------
// Local origin = cut bbox min, y up (DXF orientation).
function trayWrap(L: number, W: number, depth: number, t: number): Omit<Piece, 'id' | 'label' | 'kind'> {
    const F = FEATURES, turn = F.turnIn, gap = t + 0.5, wall = depth + F.wrapWallExtra;
    const a = turn + gap + wall; // centre panel inset
    const cx1 = a, cx2 = a + L + F.wrapCentreExtra;
    const cy1 = a, cy2 = a + W + F.wrapCentreExtra;
    const TW = cx2 + a, TH = cy2 + a;
    const tabL = cx1 - F.cornerTab, tabR = cx2 + F.cornerTab;
    const top = cy2 + wall, bot = cy1 - wall; // wall outer fold lines
    const cuts: Seg[] = [
        line(turn + gap, cy2 - 0.5, cx1 - 0.65, cy2 - 0.5),
        line(cx1 - 0.65, cy2 - 0.5, cx1 - 0.15, cy2),
        line(cx1 - 0.15, cy2, cx1 - 2.65, cy2 + gap),
        line(cx1 - 2.65, cy2 + gap, tabL, cy2 + gap),
        line(tabL, cy2 + gap, tabL, top),
        line(tabL, top, cx1 - 2, top + 2),
        line(cx1 - 2, top + 2, cx1, top + 0.5),
        line(cx1, top + 0.5, cx1, top + 1),
        line(cx1 + 1.5, top + gap, cx1, top + 4),
        line(cx1, top + 4, cx1, TH),
        line(cx1, TH, cx2, TH),
        line(cx2, TH, cx2, top + 4),
        line(cx2, top + 4, cx2 - 1.5, top + gap),
        line(cx2, top + 1, cx2, top + 0.5),
        line(cx2, top + 0.5, cx2 + 2, top + 2),
        line(cx2 + 2, top + 2, tabR, top),
        line(tabR, top, tabR, cy2 + gap),
        line(tabR, cy2 + gap, cx2 + 2.65, cy2 + gap),
        line(cx2 + 2.65, cy2 + gap, cx2 + 0.15, cy2),
        line(cx2 + 0.15, cy2, cx2 + 0.65, cy2 - 0.5),
        line(cx2 + 0.65, cy2 - 0.5, TW - turn - gap, cy2 - 0.5),
        line(TW - turn - gap, cy2 - 0.5, TW - turn - gap + 1, cy2 - 0.5),
        line(TW - turn, cy2 - 2, TW, cy2 - 2),
        line(TW, cy2 - 2, TW, cy1 + 2),
        line(TW, cy1 + 2, TW - turn, cy1 + 2),
        line(TW - turn - gap + 1, cy1 + 0.5, cx2 + 0.65, cy1 + 0.5),
        line(cx2 + 0.65, cy1 + 0.5, cx2 + 0.15, cy1),
        line(cx2 + 0.15, cy1, cx2 + 2.65, cy1 - gap),
        line(cx2 + 2.65, cy1 - gap, tabR, cy1 - gap),
        line(tabR, cy1 - gap, tabR, bot),
        line(tabR, bot, cx2 + 2, bot - 2),
        line(cx2 + 2, bot - 2, cx2, bot - 0.5),
        line(cx2, bot - 0.5, cx2, bot - 1),
        line(cx2 - 1.5, bot - gap, cx2, bot - 4),
        line(cx2, bot - 4, cx2, 0),
        line(cx2, 0, cx1, 0),
        line(cx1, 0, cx1, bot - 4),
        line(cx1, bot - 4, cx1 + 1.5, bot - gap),
        line(cx1, bot - 1, cx1, bot - 0.5),
        line(cx1, bot - 0.5, cx1 - 2, bot - 2),
        line(cx1 - 2, bot - 2, tabL, bot),
        line(tabL, bot, tabL, cy1 - gap),
        line(tabL, cy1 - gap, cx1 - 2.65, cy1 - gap),
        line(cx1 - 2.65, cy1 - gap, cx1 - 0.15, cy1),
        line(cx1 - 0.15, cy1, cx1 - 0.65, cy1 + 0.5),
        line(cx1 - 0.65, cy1 + 0.5, turn + gap, cy1 + 0.5),
        line(turn + gap, cy1 + 0.5, turn + gap - 1, cy1 + 0.5),
        line(turn, cy1 + 2, 0, cy1 + 2),
        line(0, cy1 + 2, 0, cy2 - 2),
        line(0, cy2 - 2, turn, cy2 - 2),
        line(turn + gap - 1, cy2 - 0.5, turn + gap, cy2 - 0.5),
        // relief slits at the four centre-corner fold intersections
        line(cx1, top, cx1, top + 0.5), line(cx2, top, cx2, top + 0.5),
        line(cx1, bot, cx1, bot - 0.5), line(cx2, bot, cx2, bot - 0.5),
        arc(cx1 + 1.5, top + 1, 1.5, 90, 180), arc(cx2 - 1.5, top + 1, 1.5, 0, 90),
        arc(TW - turn - gap + 1, cy2 - 2, 1.5, 0, 90), arc(TW - turn - gap + 1, cy1 + 2, 1.5, -90, 0),
        arc(cx2 - 1.5, bot - 1, 1.5, -90, 0), arc(cx1 + 1.5, bot - 1, 1.5, 180, 270),
        arc(turn + gap - 1, cy1 + 2, 1.5, 180, 270), arc(turn + gap - 1, cy2 - 2, 1.5, 90, 180),
    ];
    const folds: Seg[] = [
        line(cx1, cy2, cx2, cy2), line(cx2, cy2, cx2, cy1),
        line(cx2, cy1, cx1, cy1), line(cx1, cy1, cx1, cy2),
        line(turn + gap, cy1 + 0.5, turn + gap, cy2 - 0.5),
        line(turn, cy1 + 2, turn, cy2 - 2),
        line(TW - turn - gap, cy2 - 0.5, TW - turn - gap, cy1 + 0.5),
        line(TW - turn, cy2 - 2, TW - turn, cy1 + 2),
        line(cx1, cy2, cx1, top), line(cx1, top, cx2, top), line(cx2, top, cx2, cy2),
        line(cx1 + 1.5, top + gap, cx2 - 1.5, top + gap),
        line(tabL, top, cx1, top), line(cx2, top, tabR, top),
        line(cx2, cy1, cx2, bot), line(cx2, bot, cx1, bot), line(cx1, bot, cx1, cy1),
        line(cx2 - 1.5, bot - gap, cx1 + 1.5, bot - gap),
        line(cx1, bot, tabL, bot), line(tabR, bot, cx2, bot),
    ];
    // 3mm bleed polygon (28 lines in DXF). Vertex constants are Pacdora's offset
    // joins at the diagonal/arc corners, expressed relative to named coords.
    const b = F.bleed;
    const bleeds = poly([
        [cx2 + b, top + 4.9074], [tabR + b, top + 2.6851], [tabR + b, cy2 + 2.4732],
        [TW - turn - 0.0601, cy2 + 2.4255], [TW - turn + 1.9019, cy2 + 1],
        [TW + b, cy2 + 1], [TW + b, cy1 - 1], [TW - turn + 1.9019, cy1 - 1],
        [TW - turn - 0.0601, cy1 - 2.4255], [tabR + b, cy1 - 2.4732],
        [tabR + b, bot - 2.6851], [cx2 + b, bot - 4.9074], [cx2 + b, -b], [cx1 - b, -b],
        [cx1 - b, bot - 4.9074], [tabL - b, bot - 2.6851], [tabL - b, cy1 - 2.4732],
        [turn + 0.0601, cy1 - 2.4255], [turn - 1.9019, cy1 - 1], [-b, cy1 - 1],
        [-b, cy2 + 1], [turn - 1.9019, cy2 + 1], [turn + 0.0601, cy2 + 2.4255],
        [tabL - b, cy2 + 2.4732], [tabL - b, top + 2.6851], [cx1 - b, top + 4.9074],
        [cx1 - b, TH + b], [cx2 + b, TH + b],
    ]);
    const outline: [number, number][] = [
        [cx1, TH], [cx2, TH], [cx2, top + 4], [cx2 - 1.5, top + gap],
        [cx2, top + 1], [cx2, top + 0.5], [cx2 + 2, top + 2], [tabR, top],
        [tabR, cy2 + gap], [cx2 + 2.65, cy2 + gap], [cx2 + 0.15, cy2],
        [cx2 + 0.65, cy2 - 0.5], [TW - turn - gap + 1, cy2 - 0.5],
        [TW - turn, cy2 - 2], [TW, cy2 - 2], [TW, cy1 + 2], [TW - turn, cy1 + 2],
        [TW - turn - gap + 1, cy1 + 0.5], [cx2 + 0.65, cy1 + 0.5],
        [cx2 + 0.15, cy1], [cx2 + 2.65, cy1 - gap], [tabR, cy1 - gap],
        [tabR, bot], [cx2 + 2, bot - 2], [cx2, bot - 0.5], [cx2, bot - 1],
        [cx2 - 1.5, bot - gap], [cx2, bot - 4], [cx2, 0], [cx1, 0],
        [cx1, bot - 4], [cx1 + 1.5, bot - gap], [cx1, bot - 1],
        [cx1, bot - 0.5], [cx1 - 2, bot - 2], [tabL, bot], [tabL, cy1 - gap],
        [cx1 - 2.65, cy1 - gap], [cx1 - 0.15, cy1], [cx1 - 0.65, cy1 + 0.5],
        [turn + gap - 1, cy1 + 0.5], [turn, cy1 + 2], [0, cy1 + 2],
        [0, cy2 - 2], [turn, cy2 - 2], [turn + gap - 1, cy2 - 0.5],
        [cx1 - 0.65, cy2 - 0.5], [cx1 - 0.15, cy2], [cx1 - 2.65, cy2 + gap],
        [tabL, cy2 + gap], [tabL, top], [cx1 - 2, top + 2], [cx1, top + 0.5],
        [cx1, top + 1], [cx1 + 1.5, top + gap], [cx1, top + 4],
    ];
    return { w: r4(TW), h: r4(TH), cuts, folds, bleeds, bleed: b, outline };
}

// ---- Hard tray (bottom depth H, top depth 1.5H) ---------------------------
function trayHard(L: number, W: number, depth: number): Omit<Piece, 'id' | 'label' | 'kind'> {
    const D = depth, TW = L + 2 * D, TH = W + 2 * D, ch = D / 2; // corner chamfer
    const cx1 = D, cx2 = D + L, cy1 = D, cy2 = D + W, s = FEATURES.slit;
    const cuts: Seg[] = [
        line(0, TH - ch, ch, TH), line(ch, TH, TW - ch, TH), line(TW - ch, TH, TW, TH - ch),
        line(TW, TH - ch, TW, ch), line(TW, ch, TW - ch, 0), line(TW - ch, 0, ch, 0),
        line(ch, 0, 0, ch), line(0, ch, 0, TH - ch),
    ];
    // corner slits on the fold lines: 4 cut, 4 gap, then to the centre panel
    for (const x of [cx1, cx2]) {
        cuts.push(line(x, TH, x, TH - s), line(x, TH - 2 * s, x, cy2),
            line(x, s, x, 0), line(x, cy1, x, 2 * s));
    }
    for (const y of [cy2, cy1]) {
        cuts.push(line(0, y, s, y), line(2 * s, y, cx1, y),
            line(TW - s, y, TW, y), line(cx2, y, TW - 2 * s, y));
    }
    const folds: Seg[] = [line(cx1, cy2, cx2, cy2), line(cx2, cy2, cx2, cy1),
        line(cx2, cy1, cx1, cy1), line(cx1, cy1, cx1, cy2)];
    const outline: [number, number][] = [
        [ch, TH], [TW - ch, TH], [TW, TH - ch], [TW, ch],
        [TW - ch, 0], [ch, 0], [0, ch], [0, TH - ch],
    ];
    return { w: r4(TW), h: r4(TH), cuts, folds, bleeds: [], bleed: 0, outline };
}

// ---- Frame wrap ------------------------------------------------------------
// Body height = frame height; turn-in strip on top (gap t+0.5, strip 20,
// inset 1 at ends, split 2 wide at the panel fold, r1 arcs).
// variant 'tabs': 20mm tapered end tabs (10deg); 'plain': no end tabs.
// Strip length is W-driven only (see header): both panels are W panels,
// the first carrying the +10 that made it read as the L panel at the
// default size (L230 = W220+10). L never enters frame geometry.
function frameWrap(W: number, H: number, t: number, variant: 'tabs' | 'plain'): Omit<Piece, 'id' | 'label' | 'kind'> {
    const F = FEATURES, fh = H + 10 - t, gap = t + 0.5, turn = F.turnIn;
    const leftPanel = variant === 'tabs' ? (W + 10) - (2 * t + 0.8) : (W + 10) - (2 * t + 1.1);
    const rightPanel = W - (2 * t + 1.6);
    const bodyW = leftPanel + rightPanel;
    const tab = variant === 'tabs' ? turn : 0;
    const TW = bodyW + 2 * tab, TH = fh + gap + turn;
    const bx = tab, foldX = tab + leftPanel, bx2 = tab + bodyW;
    const taper = tab * Math.tan(10 * Math.PI / 180); // 3.5265 at tab 20
    const cuts: Seg[] = [
        line(bx, fh, bx, fh + gap),
        line(bx + 1, fh + gap + 1, bx + 1, TH),
        line(bx + 1, TH, foldX - 1, TH),
        line(foldX - 1, TH, foldX - 1, fh + gap + 1),
        line(foldX + 1, fh + gap + 1, foldX + 1, TH),
        line(foldX + 1, TH, bx2 - 1, TH),
        line(bx2 - 1, TH, bx2 - 1, fh + gap + 1),
    ];
    if (variant === 'tabs') {
        cuts.push(
            line(bx2, fh + gap, bx2, fh),
            line(bx2, fh, TW, fh - taper), line(TW, fh - taper, TW, taper),
            line(TW, taper, bx2, 0), line(bx2, 0, bx, 0),
            line(bx, 0, 0, taper), line(0, taper, 0, fh - taper), line(0, fh - taper, bx, fh),
        );
    } else {
        cuts.push(line(bx2, fh + gap, bx2, 0), line(bx2, 0, bx, 0), line(bx, 0, bx, fh));
    }
    cuts.push(
        line(foldX, fh + gap, foldX, fh),
        arc(bx, fh + gap + 1, 1, -90, 0), arc(foldX, fh + gap + 1, 1, 180, 270),
        arc(foldX, fh + gap + 1, 1, -90, 0), arc(bx2, fh + gap + 1, 1, 180, 270),
    );
    const folds: Seg[] = [
        line(bx, fh, foldX, fh), line(foldX, fh, foldX, 0),
        ...(variant === 'tabs' ? [line(bx, 0, bx, fh)] : []),
        line(foldX, fh, bx2, fh),
        ...(variant === 'tabs' ? [line(bx2, fh, bx2, 0)] : []),
        line(bx, fh + gap, foldX, fh + gap), line(foldX, fh + gap, bx2, fh + gap),
    ];
    const b = F.bleed;
    // The end-tab diagonal bleed joins sit where the 3mm offset of the
    // 10deg tab diagonal meets x=bx-b / x=bx2+b: y=fh+2.5173 (the same
    // 2.5173 as the TW+b / -b joins), independent of the fold gap. It
    // was written fh+gap+0.0173, which coincides only at t2 (gap 2.5)
    // and let the bleed close to 1.52mm from the cut at t0.5.
    const bleeds = variant === 'tabs' ? poly([
        [bx2 + 2.0438, fh + gap + 2.7137], [bx2 + b, fh + gap + 2.5622],
        [bx2 + b, fh + 2.5173], [TW + b, fh - taper + 2.5173], [TW + b, taper - 2.5173],
        [bx2 + 0.2625, -b], [bx - 0.2625, -b], [-b, taper - 2.5173],
        [-b, fh - taper + 2.5173], [bx - b, fh + 2.5173], [bx - b, fh + gap + 1.8384],
        [bx - 2, fh + gap + 2.3479], [bx - 2, TH + b], [bx2 + 1.9924, TH + b],
    ]) : poly([
        [bx2 + 2.0438, fh + gap + 2.7137], [bx2 + b, fh + gap + 2.5622],
        [bx2 + b, -b], [-b, -b], [-b, fh + gap + 1.8384],
        [bx - 2, fh + gap + 2.3479], [bx - 2, TH + b], [bx2 + 1.9924, TH + b],
    ]);
    const outline: [number, number][] = [
        [bx + 1, TH], [foldX - 1, TH], [foldX - 1, fh + gap + 1],
        [foldX, fh + gap], [foldX + 1, fh + gap + 1], [foldX + 1, TH],
        [bx2 - 1, TH], [bx2 - 1, fh + gap + 1], [bx2, fh + gap],
        ...(variant === 'tabs'
            ? [[bx2, fh], [TW, fh - taper], [TW, taper], [bx2, 0], [bx, 0],
                [0, taper], [0, fh - taper], [bx, fh]] as [number, number][]
            : [[bx2, 0], [bx, 0], [bx, fh]] as [number, number][]),
        [bx, fh + gap], [bx + 1, fh + gap + 1],
    ];
    return { w: r4(TW), h: r4(TH), cuts, folds, bleeds, bleed: b, outline };
}

// ---- Frame hard ------------------------------------------------------------
// Height H+10-t, panels ((W+10)-(2t+1.1)) + (W-(2t+1.1)) — W-driven
// length only, L never enters (see header) — end steps t deep,
// bands fh/4 / fh/2 / fh/4. 'outer': end bands full width, middle recessed;
// 'middle': middle band full width, end bands recessed. Fold slit 4/52/4.
function frameHard(W: number, H: number, t: number, variant: 'outer' | 'middle'): Omit<Piece, 'id' | 'label' | 'kind'> {
    const fh = H + 10 - t, step = t;
    const leftPanel = (W + 10) - (2 * t + 1.1), TW = leftPanel + (W - (2 * t + 1.1));
    const q = fh / 4;
    const cuts: Seg[] = variant === 'outer' ? [
        line(step, fh, TW - step, fh), line(TW - step, fh, TW, fh),
        line(TW, fh, TW, fh - q), line(TW, fh - q, TW - step, fh - q),
        line(TW - step, fh - q, TW - step, q), line(TW - step, q, TW, q),
        line(TW, q, TW, 0), line(TW, 0, 0, 0), line(0, 0, 0, q),
        line(0, q, step, q), line(step, q, step, fh - q), line(step, fh - q, 0, fh - q),
        line(0, fh - q, 0, fh), line(0, fh, step, fh),
    ] : [
        line(step, fh, TW - step, fh), line(TW - step, fh, TW - step, fh - q),
        line(TW - step, fh - q, TW, fh - q), line(TW, fh - q, TW, q),
        line(TW, q, TW - step, q), line(TW - step, q, TW - step, 0),
        line(TW - step, 0, step, 0), line(step, 0, step, q),
        line(step, q, 0, q), line(0, q, 0, fh - q), line(0, fh - q, step, fh - q),
        line(step, fh - q, step, fh),
    ];
    cuts.push(line(leftPanel, fh, leftPanel, fh - 4), line(leftPanel, 0, leftPanel, 4));
    const folds: Seg[] = [line(leftPanel, fh - 8, leftPanel, 8)];
    const outline: [number, number][] = variant === 'outer' ? [
        [step, fh], [TW, fh], [TW, fh - q], [TW - step, fh - q],
        [TW - step, q], [TW, q], [TW, 0], [0, 0], [0, q], [step, q],
        [step, fh - q], [0, fh - q], [0, fh],
    ] : [
        [step, fh], [TW - step, fh], [TW - step, fh - q], [TW, fh - q],
        [TW, q], [TW - step, q], [TW - step, 0], [step, 0], [step, q],
        [0, q], [0, fh - q], [step, fh - q],
    ];
    return { w: r4(TW), h: r4(fh), cuts, folds, bleeds: [], bleed: 0, outline };
}

/**
 * One DXF segment as an SVG subpath in editor coords: X = ox + x,
 * Y = oy + (h - y) for a piece of height h whose cut top sits at oy.
 * DXF arcs run counter-clockwise (y up); after the y flip they run
 * counter-clockwise on screen too, i.e. SVG sweep-flag 0.
 */
function segPath(s: Seg, ox: number, oy: number, h: number): string {
    const X = (x: number) => r4(ox + x);
    const Y = (y: number) => r4(oy + h - y);
    if (s.type === 'line') return `M${X(s.x1)} ${Y(s.y1)}L${X(s.x2)} ${Y(s.y2)}`;
    const a1 = s.start * Math.PI / 180, a2 = s.end * Math.PI / 180;
    const x1 = s.cx + s.r * Math.cos(a1), y1 = s.cy + s.r * Math.sin(a1);
    const x2 = s.cx + s.r * Math.cos(a2), y2 = s.cy + s.r * Math.sin(a2);
    const sweepDeg = ((s.end - s.start) % 360 + 360) % 360;
    return `M${X(x1)} ${Y(y1)}A${s.r} ${s.r} 0 ${sweepDeg > 180 ? 1 : 0} 0 ${X(x2)} ${Y(y2)}`;
}

const segsPath = (segs: Seg[], ox: number, oy: number, h: number) =>
    segs.map((s) => segPath(s, ox, oy, h)).join('');

/**
 * Synthetic assembled-3D net (see header). Editor coords, y down, back
 * of the box at y=0, front at y=Wo. Positive foldAngle folds towards
 * the inside face.
 *
 * Lift-off lid within the Panel tree model: a second root is not an
 * option (nothing in types/design.ts gives a root a raised/offset
 * placement, so a separate lid root would stay in the sheet plane),
 * and a visible strap up the back reads as a hinge. Instead the lid
 * tray hangs off a previewHidden two-link lift arm:
 *
 *   base (inset o per side) -> 4 bottom walls (depth H)
 *   base -> 4 frame faces (height H+10-t, inset t+0.7 from the lid
 *           planes, tops at z=H+10)
 *   base back edge -> hidden link 1 -> hidden link 2 -> hidden jog
 *           (o deep) -> lid top (outer footprint, z=2.5H+10.3 closed)
 *           -> 4 lid walls (depth 1.5H) hanging to z=H+10.3, each
 *           o=0.35 outside the base wall below it.
 *
 * The links are equal, together 2.5H+10.3+lift long. Closed, they bend
 * at the elbow (hidden, behind the box) so the lid seats; over the
 * last fold stage their foldCurves straighten them, which raises the
 * already-formed lid tray vertically by `lift` with no sideways shift
 * and no visible hinge — the open/mid state is a lid lifted off the
 * exposed frame rim, and closing lowers it straight onto the frame.
 * The jog keeps the lid top's back edge o outside the base back plane
 * at every lift height; the lid top's foldCurve holds it horizontal
 * (180deg) throughout. If a renderer ignored foldCurve, the foldAngles
 * alone still seat the lid correctly in the closed state.
 *
 * Stages: base walls and frames first, lid walls form on the hovering
 * lid top, then the lift arm lowers the lid last.
 */
function buildAssembly(
    L: number, W: number, H: number, t: number,
    sizes: NonNullable<DielineResult['sizes']>,
): DielineResult {
    const Lo = L + 0.3, Wo = W + 0.3; // outer footprint = lid footprint
    const a = H, d = 1.5 * H, g = 10.3; // base depth, lid depth, rim band
    const fh = H + 10 - t; // frame face height; tops at t + fh = H + 10
    const o = 0.35; // lid walls sit this far outside the bottom walls
    // Assembly frame faces are a separate synthetic rim (not the sheet
    // frame strips, whose length is W-only): back/front faces must span
    // the L side and left/right the W side so the rim fits the LxW box
    // at any L, so fx stays L-driven here on purpose.
    const fx = L - (2 * t + 1.1), fy = W - (2 * t + 1.1); // frame face lengths
    const ix = (Lo - fx) / 2, iy = (Wo - fy) / 2; // frame inset from lid planes (= t + 0.7)
    const topZ = a + g + d; // lid top height closed = outer depth 2.5H + 10.3
    // Lift arm: two equal hidden links from the base back edge (z=0) to
    // the lid top back edge. Straight (open) they reach topZ + lift;
    // bent at the elbow by theta each way (closed) they reach topZ.
    const lift = 0.6 * d;
    const link = (topZ + lift) / 2;
    const theta = Math.acos(topZ / (topZ + lift)) * 180 / Math.PI;
    const armW = Math.min(Lo, Math.max(20, Math.min(70, Lo * 0.28)));
    const armX = (Lo - armW) / 2;
    // Net layout along -y from the base back edge (y=o): link1, link2,
    // jog, lid top, lid front wall. The lid back wall net overlaps the
    // hidden links (separate piece in reality, as in book 360091).
    const link1Y = o - link; // link1 far edge / link2 hinge
    const link2Y = link1Y - link; // link2 far edge / jog hinge
    const jogY = link2Y - o; // jog far edge / lid top back edge
    const lidTopY = jogY - Wo; // lid top front edge in the net

    const rectPanel = (
        id: string, name: string,
        x: number, y: number, w: number, h: number,
        parentId: string | undefined,
        hinge: Panel['hinge'], foldAngle: number,
        foldStage: [number, number],
        extra?: Partial<Panel>,
    ): Panel => ({
        id, name,
        polygon: [
            { x: r4(x), y: r4(y) }, { x: r4(x + w), y: r4(y) },
            { x: r4(x + w), y: r4(y + h) }, { x: r4(x), y: r4(y + h) },
        ],
        ...(parentId ? { parentId } : {}),
        ...(hinge ? { hinge } : {}),
        foldAngle, foldStage, side: 'outside',
        ...extra,
    });
    const hingeH = (x1: number, x2: number, y: number) =>
        ({ a: { x: r4(x1), y: r4(y) }, b: { x: r4(x2), y: r4(y) } });
    const hingeV = (x: number, y1: number, y2: number) =>
        ({ a: { x: r4(x), y: r4(y1) }, b: { x: r4(x), y: r4(y2) } });
    const curve = (from: number, to: number): Panel['foldCurve'] =>
        [{ at: 0, angle: r4(from) }, { at: 1, angle: r4(to) }];

    const bottomStage: [number, number] = [0, 0.35];
    const frameStage: [number, number] = [0.05, 0.4];
    const lidFormStage: [number, number] = [0.1, 0.45];
    const liftStage: [number, number] = [0.55, 1];
    const panels: Panel[] = [
        rectPanel('assembly-base', 'Bottom base', o, o, Lo - 2 * o, Wo - 2 * o,
            undefined, undefined, 0, bottomStage),
        rectPanel('assembly-bottom-back', 'Bottom back wall', o, o - a, Lo - 2 * o, a,
            'assembly-base', hingeH(o, Lo - o, o), 90, bottomStage),
        rectPanel('assembly-bottom-front', 'Bottom front wall', o, Wo - o, Lo - 2 * o, a,
            'assembly-base', hingeH(o, Lo - o, Wo - o), 90, bottomStage),
        rectPanel('assembly-bottom-left', 'Bottom left wall', o - a, o, a, Wo - 2 * o,
            'assembly-base', hingeV(o, o, Wo - o), 90, bottomStage),
        rectPanel('assembly-bottom-right', 'Bottom right wall', Lo - o, o, a, Wo - 2 * o,
            'assembly-base', hingeV(Lo - o, o, Wo - o), 90, bottomStage),
        // Inner frames: two L-shaped pieces modelled as their 4 faces.
        // Polygons offset t from their hinge so the folded faces start
        // on the inside floor (board thickness t above the base outer
        // face) and their tops reach t + fh = H + 10, just under the
        // lid rim at H + 10.3, backing the exposed rim band between
        // the trays on all four sides.
        rectPanel('assembly-frame-back', 'Frame back', ix, iy - t - fh, fx, fh,
            'assembly-base', hingeH(ix, ix + fx, iy), 90, frameStage),
        rectPanel('assembly-frame-front', 'Frame front', ix, Wo - iy + t, fx, fh,
            'assembly-base', hingeH(ix, ix + fx, Wo - iy), 90, frameStage),
        rectPanel('assembly-frame-left', 'Frame left', ix - t - fh, iy, fh, fy,
            'assembly-base', hingeV(ix, iy, iy + fy), 90, frameStage),
        rectPanel('assembly-frame-right', 'Frame right', Lo - ix + t, iy, fh, fy,
            'assembly-base', hingeV(Lo - ix, iy, iy + fy), 90, frameStage),
        // Hidden lift arm (previewHidden: hierarchy only, never drawn,
        // so no hinge shows in the rim band or up the back). Link 1
        // hinges on the base back edge; closed it leans back by theta,
        // link 2 leans forward by theta, the jog steps o out to the
        // lid back plane. Opening straightens both links to vertical.
        rectPanel('assembly-lift-link-1', 'Lid lift link 1 (hidden)',
            armX, link1Y, armW, link,
            'assembly-base', hingeH(armX, armX + armW, o),
            90 - theta, liftStage,
            { previewHidden: true, foldCurve: curve(90, 90 - theta) }),
        rectPanel('assembly-lift-link-2', 'Lid lift link 2 (hidden)',
            armX, link2Y, armW, link,
            'assembly-lift-link-1', hingeH(armX, armX + armW, link1Y),
            2 * theta, liftStage,
            { previewHidden: true, foldCurve: curve(0, 2 * theta) }),
        rectPanel('assembly-lift-jog', 'Lid lift jog (hidden)',
            armX, jogY, armW, o,
            'assembly-lift-link-2', hingeH(armX, armX + armW, link2Y),
            -90 - theta, liftStage,
            { previewHidden: true, foldCurve: curve(-90, -90 - theta) }),
        // Lid tray: top held horizontal, walls fold down outside the
        // base walls. The back wall nets over the hidden arm, on the
        // other side of the lid top's back edge.
        rectPanel('assembly-lid-top', 'Lid top', 0, lidTopY, Lo, Wo,
            'assembly-lift-jog', hingeH(armX, armX + armW, jogY),
            180, lidFormStage, { foldCurve: curve(180, 180) }),
        rectPanel('assembly-lid-back', 'Lid back wall', 0, jogY, Lo, d,
            'assembly-lid-top', hingeH(0, Lo, jogY), 90, lidFormStage),
        rectPanel('assembly-lid-front', 'Lid front wall', 0, lidTopY - d, Lo, d,
            'assembly-lid-top', hingeH(0, Lo, lidTopY), 90, lidFormStage),
        rectPanel('assembly-lid-left', 'Lid left wall', -d, lidTopY, d, Wo,
            'assembly-lid-top', hingeV(0, lidTopY, lidTopY + Wo), 90, lidFormStage),
        rectPanel('assembly-lid-right', 'Lid right wall', Lo, lidTopY, d, Wo,
            'assembly-lid-top', hingeV(Lo, lidTopY, lidTopY + Wo), 90, lidFormStage),
    ];

    // Shift the net into positive sheet coords (bbox min at 0,0);
    // hinges shift with their panels, so folded geometry is unchanged.
    const minX = Math.min(...panels.flatMap((p) => p.polygon.map((q) => q.x)));
    const minY = Math.min(...panels.flatMap((p) => p.polygon.map((q) => q.y)));
    const shiftPt = (q: Pt): Pt => ({ x: r4(q.x - minX), y: r4(q.y - minY) });
    for (const p of panels) {
        p.polygon = p.polygon.map(shiftPt);
        if (p.hinge) p.hinge = { a: shiftPt(p.hinge.a), b: shiftPt(p.hinge.b) };
    }
    const xs = panels.flatMap((p) => p.polygon.map((q) => q.x));
    const ys = panels.flatMap((p) => p.polygon.map((q) => q.y));
    return {
        panels,
        cutPath: panels.map((p) =>
            p.polygon.map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join('') + 'Z').join(''),
        creasePaths: panels
            .filter((p) => p.hinge)
            .map((p) => `M${p.hinge!.a.x} ${p.hinge!.a.y}L${p.hinge!.b.x} ${p.hinge!.b.y}`),
        bleedPath: '',
        bleed: 0,
        safePath: safePathFor(panels),
        overallSize: {
            width: r4(Math.max(...xs) - Math.min(...xs)),
            height: r4(Math.max(...ys) - Math.min(...ys)),
        },
        sizes,
    };
}

export function generateSquarePerfume36018008(params: BoxParams): DielineResult {
    // Unit conversion: every consumed field is in the box's unit and
    // converted here — length/width/depth and board thickness
    // (rigid.boardThickness, else thickness). The other rigid fields
    // (turnIn/lidDepth/lidClearance/shoulderHeight/magnet/ribbonPull)
    // and flapSizes are NOT consumed: turn-in etc. are fixed DXF
    // constants and this model has no flap details, so they need no
    // conversion (wire them through toMm if that ever changes).
    // Round the inch product to 6dp so float dust (208.6mm via inches
    // = 208.59999999999997) cannot flip an output rounding boundary.
    const toMm = (v: number) => (params.unit === 'in' ? Math.round(v * 25.4 * 1e6) / 1e6 : v);
    const L = toMm(params.length);
    const W = toMm(params.width);
    // Pacdora height limit: H minimum 20 (H10 clamps to 20), no max
    // observed to H300.
    const H = Math.max(20, toMm(params.depth));
    // Board thickness: rigid board setting when present, else the box
    // thickness; clamped to Pacdora's 0.5-5 range for this model.
    const tRaw = toMm(params.rigid?.boardThickness ?? params.thickness);
    const { min: tMin } = SQUARE_PERFUME_36018008.thicknessRange;
    // Pacdora thickness cap falls with size: range 0.5-3 at L130, L180
    // and 130x110x30, 0.5-5 at default 230x220 (and L280); t
    // auto-clamped to 1 at L50 and 0.5 at L40. Cap is a step function
    // of min(L,W) (H does not move it: 130x110x30 caps like L130);
    // tier boundaries between the read points are fitted, not probed
    // (3->5 somewhere in min 180..220, 1->3 in 50..110, 0.5->1 in
    // 40..50). The old 2 / 3.5 tiers matched no Pacdora reading.
    const minDim = Math.min(L, W);
    const tMax = minDim < 45 ? 0.5 : minDim < 80 ? 1 : minDim < 200 ? 3 : 5;
    const t = Math.min(tMax, Math.max(tMin, tRaw));

    // Pacdora canvas order, row-major: hard board left column, wrapping
    // paper right column; rows bottom, top, left frame, right frame.
    // Bottom depth H, top (lid) depth 1.5H. Piece-local geometry is the
    // DXF geometry unchanged; only sheet placement/labels follow canvas.
    const pieces: Piece[] = [
        { id: 'bottom-hard', label: 'Hard board paper of bottom box', kind: 'hard', ...trayHard(L, W, H) },
        { id: 'bottom-wrap', label: 'Wrapping paper of bottom box', kind: 'wrap', ...trayWrap(L, W, H, t) },
        { id: 'top-hard', label: 'Hard board paper of top box', kind: 'hard', ...trayHard(L, W, 1.5 * H) },
        { id: 'top-wrap', label: 'Wrapping paper of top box', kind: 'wrap', ...trayWrap(L, W, 1.5 * H, t) },
        { id: 'left-frame-hard', label: 'Left - Hard board paper of interior frame', kind: 'hard', ...frameHard(W, H, t, 'outer') },
        { id: 'left-frame-wrap', label: 'Left - wrapping paper of interior frame', kind: 'wrap', ...frameWrap(W, H, t, 'tabs') },
        { id: 'right-frame-hard', label: 'Right - Hard board paper of interior frame', kind: 'hard', ...frameHard(W, H, t, 'middle') },
        { id: 'right-frame-wrap', label: 'Right - wrapping paper of interior frame', kind: 'wrap', ...frameWrap(W, H, t, 'plain') },
    ];

    const bleed = FEATURES.bleed;
    const labelHeadroom = 20; // first sheet label baseline sits above row 1
    // 2-column grid: column cut-left edges, 90mm gap between cut boxes.
    const colW = [0, 1].map((c) => Math.max(...pieces.filter((_, i) => i % 2 === c).map((p) => p.w)));
    const colX = [bleed, bleed + colW[0] + FEATURES.layoutGap];
    const rowY: number[] = [];
    for (let r = 0; r < 4; r++) {
        const rowH = Math.max(pieces[2 * r].h, pieces[2 * r + 1].h);
        rowY.push(r === 0 ? labelHeadroom : rowY[r - 1] + Math.max(pieces[2 * (r - 1)].h, pieces[2 * (r - 1) + 1].h) + FEATURES.layoutGap);
        void rowH;
    }
    const panels: Panel[] = [];
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const sheetLabels: NonNullable<DielineResult['sheetLabels']> = [];
    const editorStack: NonNullable<DielineResult['editorStack']> = [];
    const cutParts: string[] = [];
    const bleedParts: string[] = [];
    const creasePaths: string[] = [];

    for (const [i, p] of pieces.entries()) {
        const ox = colX[i % 2];
        const oy = rowY[Math.floor(i / 2)];
        const polygon: Pt[] = p.outline.map(([x, y]) => ({ x: r4(ox + x), y: r4(oy + p.h - y) }));
        panels.push({
            id: p.id,
            name: p.label,
            polygon,
            foldAngle: 0,
            side: 'outside',
            part: p.id as DesignPartKey,
        });
        partPaths[p.id] = {
            cutPath: segsPath(p.cuts, 0, 0, p.h),
            creasePaths: p.folds.map((s) => segPath(s, 0, 0, p.h)),
            bleedPath: segsPath(p.bleeds, 0, 0, p.h),
        };
        cutParts.push(segsPath(p.cuts, ox, oy, p.h));
        if (p.bleeds.length) bleedParts.push(segsPath(p.bleeds, ox, oy, p.h));
        for (const s of p.folds) creasePaths.push(segPath(s, ox, oy, p.h));
        sheetLabels.push({ text: p.label, x: ox, y: r4(oy - 8), width: p.w });
        editorStack.push({ part: p.id, x: ox, y: r4(oy), width: p.w, height: p.h });
    }
    const stackBottom = rowY[3] + Math.max(pieces[6].h, pieces[7].h);
    const sizes: NonNullable<DielineResult['sizes']> = {
        inner: {
            length: r4(L - 4 * t - 0.6),
            width: r4(W - 4 * t - 0.6),
            depth: r4(2.5 * H - 2 * t + 10),
        },
        knife: { length: r4(L), width: r4(W), depth: r4(H) },
        outer: {
            length: r4(L + 0.3),
            width: r4(W + 0.3),
            depth: r4(2.5 * H + 10.3),
        },
        foldOffset: 0,
    };

    return {
        assemblyDieline: buildAssembly(L, W, H, t, sizes),
        panels,
        cutPath: cutParts.join(''),
        creasePaths,
        bleedPath: bleedParts.join(''),
        dxfBleed: true,
        partPaths,
        bleed,
        safePath: safePathFor(panels),
        overallSize: {
            width: r4(colX[1] + colW[1] + bleed),
            height: r4(stackBottom),
        },
        editorStack,
        sizes,
        parts: pieces.map((p) => p.id),
        chipboard: pieces
            .filter((p) => p.kind === 'hard')
            .map((p) => ({
                part: p.id as DesignPartKey,
                name: p.label,
                width: p.w,
                height: p.h,
                quantity: 1,
            })),
        combinedSheet: true,
        sheetLabels,
    };
}

export default generateSquarePerfume36018008;
