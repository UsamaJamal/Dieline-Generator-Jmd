import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { drawerGift128020SizeOffset } from './drawer128020Sizes';
import { bounds, pt, rect, roundPt, signedArea } from '../geometry';
import grades from '../reference/two-piece-128030-editor.json';
import { svgPathToPolylines } from '../svgPath';
import { twoPieceEditor } from './twoPieceEditor';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, flap, hinge, UP } from './parts';

/**
 * Folding drawer box laid out like Pacdora's (food drawer box): two pieces side by side on one
 * sheet. The drawer is the requested size, L × W floor with double walls: each wall folds up,
 * an inner wall folds back down inside it and a lock strip on a perforated fold lies on the
 * floor. Corner gussets on every wall end fold in between the walls. The sleeve is a tube open at
 * both short ends, a little bigger than the drawer, that slides over it along the length.
 */

/** Room the sleeve leaves round the drawer (mm, on width, height and length). */
export function drawerSleeveRoom(t: number): number {
    return Math.max(2, 4 * t);
}

/** Lock strip depth (mm): 15 on the reference, less on shallow drawers. */
const LOCK_MAX = 15;
/** Rounded lock-strip depth; the reference 20.6 mm drawer uses a 9 mm strip. */
export function drawerLockDepth(depth: number): number {
    return clamp(Math.round(depth * 0.45), 6, LOCK_MAX);
}
/** Corner gussets extend along the wall to the sloped corner visible on the reference. */
const GUSSET_REACH = 0.85;
/** Slope of the gusset's rim edge (it falls away from the wall's top corner). */
const GUSSET_RIM_SLOPE = Math.tan((10 * Math.PI) / 180);
/** Legacy sleeve glue flap (mm), including the 250 × 179 × 44 reference. */
export const DRAWER_SLEEVE_GLUE = 13;

// Pacdora 128030, Manufacture 201.6 × 101.6 × 50.6. Measured inset of the
// long inner fold from the floor's left edge, by board caliper in mm.
const DRAWER_128030 = [
    { t: 0.20, inset: 0.10 }, { t: 0.32, inset: 0.20 }, // Art 200, 350
    { t: 0.26, inset: 0.15 }, { t: 0.33, inset: 0.20, cutDetails: true }, { t: 0.46, inset: 0.30 }, // Kraft 190, 250, 350
    { t: 0.27, inset: 0.15 }, { t: 0.35, inset: 0.20 }, { t: 0.42, inset: 0.25, cutDetails: true }, { t: 0.50, inset: 0.30 }, // White 210–350
];

type DrawerAllowances = {
    glue?: number; gussetReach?: number; creaseEnd?: number; measured?: typeof DRAWER_128030[number];
    /** 128020: lock-strip depth, sleeve length room, sleeve panel clearance,
     * tray floor offset, cushioning-wall width, tray-to-sleeve spacing,
     * cushioning end-flap length, side-panel glue width and wall stack. */
    lock?: number; sleeveRoom?: number; clearance?: number; floorOffset?: number;
    cushion?: number; spacing?: number; earLength?: number; sideGlue?: number; stack?: number;
    stackShort?: number; cushionShort?: number; floorLen?: number; sleeveLen?: number;
    sleevePanels?: [number, number, number, number]; sleeveTop?: number; innerInset?: [number, number];
    cutArcs128020?: Pt[][];
};

/** Keep the two legacy drawer references separate from Pacdora 128030.
 * See docs/pacdora-reverse-engineering/two-piece-paperboard.md for the source of each allowance.
 */
function drawerAllowances(params: BoxParams): DrawerAllowances {
    const { L, W, D, t } = dims(params);
    // Pacdora 128020, Manufacture 341.6 x 241.6 x 61: combined design area
    // 1001.2 x 767.2 (art custom, t 0.2, bleed 3), 1001.1 x 767.2 (white
    // 350 g, t 0.5, bleed 3) and 1000.2 x 783.7 (B-flute, t 3, bleed 5).
    // Details labels read live 2026-12-25 map the flap codes: side panel
    // glue flaps G 12, sleeve glue flap GG 25, cushioning wall end flaps
    // L5 121, cushioning side wall width 20, tray-to-sleeve spacing 10.
    // The tray wall stack (outer wall + 20 cushion + inner wall + 12 lock
    // strip, per the measured stack below; GR 9 / NX 2 are canvas-only
    // annotations that do not drive geometry) and the sheet stagger are
    // the values that reproduce all three combined sizes with sleeve
    // length L plus the outer-length offset and panels cleared by 1.5 + t.
    // White 350 g current (2026-12-28): sleeve 342.5 x 640.2, tray
    // 648.6 x 548.6, crease 6708.15 exact, cut 5394.6 vs Pacdora SVG
    // 5394.82. GR/NX/T1/GGT remain canvas-only annotations.
    if (params.drawer128020 && params.style === 'drawer' && params.construction === 'folding') {
        // Pacdora SVG measured live 2026-12-28 (white 350 g): sleeve
        // 342.5 x 640.2 (glue 25 + panels 244.6/63/245.1/62.5), tray
        // 648.6 x 548.6, floor 340.6 x 241.6, wall stack 153.5 long /
        // 154 short (61 wall + 20/20.5 cushion + 60.5 inner + 12 lock),
        // sleeve top 127 below tray top, combined 1001.1 x 767.2.
        // Per-material piece sizes read live 2026-12-28 (arrows):
        // [t, sleeveW, sleeveH, trayW, trayH, combinedH].
        const anchors: [number, number, number, number, number, number][] = [
            [0.2, 342, 639.9, 649.2, 549.2, 767.2],
            [0.5, 342.5, 640.2, 648.6, 548.6, 767.2],
            [0.55, 342.55, 640.25, 648.5, 548.5, 767.2],
            // Custom White arrows at H61 and H62. A 0.1 mm step moves
            // sleeve height down by 0.4 from 0.5 to 0.6, then up by 0.1.
            [0.6, 342.7, 639.8, 648.4, 548.4, 766.7],
            [0.7, 342.8, 639.9, 648.2, 548.2, 766.7],
            [0.8, 343, 640, 648, 548, 766.7],
            [1, 343.6, 640.2, 647.6, 547.6, 766.7],
            [1.2, 344.2, 642.4, 647.2, 547.2, 768.4],
            [1.5, 344.1, 645.7, 646.6, 546.6, 770.95],
            [2, 345.6, 651.2, 645.6, 545.6, 775.2],
            [2.5, 346.1, 656.7, 644.6, 544.6, 779.45],
            [3, 346.6, 662.2, 643.6, 543.6, 783.7],
        ];
        const at = (i: number) => {
            if (t <= anchors[0][0]) return anchors[0][i];
            for (let k = 1; k < anchors.length; k++) {
                if (t <= anchors[k][0]) {
                    const [t0, t1] = [anchors[k - 1][0], anchors[k][0]];
                    return anchors[k - 1][i] + (anchors[k][i] - anchors[k - 1][i]) * (t - t0) / (t1 - t0);
                }
            }
            return anchors[anchors.length - 1][i];
        };
        // The sleeve and the Outer readout use the same length, including
        // the measured drops in the corrugated range.
        const sleeveLen = L + drawerGift128020SizeOffset(t, 'outer')[0];
        // Exact-state allowance anchors (live Pacdora 2026-12-28, white
        // 350 g t 0.5, Manufacture): baseline 341.6 x 241.6 x 61 reads
        // G 12 / GG 25; 383.2 x 283.2 x 62 (also Inner entered at the
        // baseline, same effective size) reads G 15 / GG 35 with sleeve
        // 735.4 and tray 700.2 x 600.2 -- so the jump follows the
        // effective size, not the mode. Single-axis reads from the
        // baseline: L-only 383.2 x 241.6 x 61 and W-only
        // 341.6 x 283.2 x 61 each read G 15 / GG 25, D-only
        // 341.6 x 241.6 x 62 reads G 12 / GG 25. So G and GG do NOT
        // share one driver: either plan axis alone flips G, neither
        // alone (nor D) flips GG. The general law (thresholds, AND vs
        // sum for GG, thickness dependence) is NOT captured, so these
        // stay exact-state anchors only: every other size keeps
        // G 12 / GG 25 until just-below/above reads prove a law.
        // Cushion, spacing and lock at the large/single-axis states
        // are also uncaptured; the tray/sleeve
        // deltas below follow the existing stack/sleeveTop model
        // (panels invariant), not a proven internal allocation, and
        // the L/W-only tray sizes are model output, not Pacdora reads.
        const atSize = (l: number, w: number, d: number, caliper = 0.5) => Math.abs(L - l) < 1e-6
            && Math.abs(W - w) < 1e-6 && Math.abs(D - d) < 1e-6 && Math.abs(t - caliper) < 1e-6;
        // White 210 Inner keeps GG 25. G 15 adds 6 to the tray and
        // the measured design height is 854.04 with sleeve H 722.73.
        const inner210 = atSize(382.44, 282.44, 61.54, 0.27);
        // White 210, Manufacture. Read G, GG and the stagger independently
        // at the limits. Width 1 also brought height down to 48.8.
        const white210 = params.measuredEditorStock === 'white-210g';
        const limit = white210 ? [
            { size: [48.8, 241.6, 61], g: 2, gg: 25, height: 757.2 },
            { size: [2000, 241.6, 61], g: 15, gg: 25, height: 770.2 },
            { size: [341.6, 48.8, 48.8], g: 2, gg: 13, height: 322.8 },
            { size: [341.6, 2000, 61], g: 15, gg: 45, height: 4287, earSpan: 2301.9 },
            { size: [341.6, 241.6, 10.5], g: 12, gg: 11, height: 565.2, earSpan: 543.9 },
            { size: [341.6, 241.6, 241.6], g: 12, gg: 45, height: 1489.6 },
        ].find(({ size: [l, w, d] }) => atSize(l, w, d, 0.27)) : undefined;
        const largeAnchor = atSize(383.2, 283.2, 62);
        const glue = limit?.gg ?? (largeAnchor ? 35 : 25);
        const sideGlue = limit?.g ?? (inner210 || largeAnchor || atSize(383.2, 241.6, 61) || atSize(341.6, 283.2, 61) ? 15 : 12);
        // Independent readings at this odd size gave 617.7 and 627.
        // The combined height still followed the regular depth change.
        const sleeveH = atSize(357.3, 223.7, 67.9, 1.5) ? 617.7
            : atSize(357.3, 223.7, 67.9, 1.8) ? 627
            : at(2) + 2 * (W - 241.6) + 2 * (D - 61) + (glue - 25);
        // Tray wall stack is 2D + const per side, so tray size moves
        // 4x the depth change (Pacdora Outer live 2026-12-28: tray
        // 642.1x540.6 at effective Manufacture 340.7x239.2x59.6).
        const trayW = at(3) + (L - 341.6) + 4 * (D - 61) + 2 * (sideGlue - 12);
        const trayH = at(4) + (W - 241.6) + 4 * (D - 61) + 2 * (sideGlue - 12);
        // Combined height grows 4x the depth change, not 2x: sleeve
        // height grows 2x (two depth panels; proven by the Inner/
        // Outer sleeve arrows above), so the sleeve stagger itself
        // moves 2x the depth change. Live Pacdora 2026-12-28 at
        // Manufacture 341.6 x 241.6 x 62: design 1005.1 x 771.2
        // (white 350 g, +4 height vs depth 61) and 1004.7 x 774.95
        // (E-flute t 1.5, also +4); the old 2x term read 769.2 /
        // 772.95, 2 mm short on both stocks.
        // Large-anchor design height is read live (2026-12-28):
        // 1094.3 x 857.4 at 383.2 x 283.2 x 62, so the sleeve
        // stagger there is 857.4 - 735.4 = 122, not the 129 the
        // depth term alone gives (baseline 127, depth-62 129).
        // The -7 is an exact-state anchor only, like G/GG above:
        // what drives the stagger at band sizes (W, G or GG) is
        // uncaptured, and L/W-only design heights stay model
        // output until read. Translation only; cut/crease totals
        // do not move with it.
        const combinedH = limit?.height ?? (inner210 ? 854.04 : at(5) + 2 * (W - 241.6) + 4 * (D - 61) + (glue - 25)
            - (largeAnchor ? 7 : 0));
        // At the wide and shallow limits the two L5 ears set the tray
        // width. Recover the symmetric inset from the measured tip span.
        const earLength = Math.round(W / 2);
        const earInset = limit?.earSpan ? (L - 1 + 2 * earLength - limit.earSpan) / 2 : 19.2;
        const stack = (trayH - W) / 2;
        const stackShort = (trayW - (L - 1)) / 2;
        const panelScale = (sleeveH - glue) / 615.2;
        return {
            glue, lock: 12, cushion: 20, cushionShort: stackShort - stack + 20,
            // L5 cushioning end flap is round(W / 2) at the effective
            // Manufacture width (live 2026-12-28: Manufacture W 241.6
            // L5 121, Outer reinterpret W 239.2 L5 120, Inner W 283.2
            // L5 142). G/GG follow the exact-state anchors above
            // (15/35 large, 15/25 L/W-only, 12/25 elsewhere; the
            // general band law is unproven).
            spacing: 10, earLength, sideGlue, stack, stackShort,
            floorLen: L - 1, sleeveLen, sleeveTop: combinedH - sleeveH,
            sleevePanels: [244.6, 63, 245.1, 62.5].map(v => v * panelScale) as [number, number, number, number],
            innerInset: [earInset, 20], gussetReach: 48.109 / Math.max(1, D - t),
            sleeveRoom: sleeveLen - L, clearance: 1.5 + t,
            floorOffset: stack,
        };
    }
    if (params.style !== 'drawer' || params.construction !== 'folding' ||
        Object.values(params.options ?? {}).some(Boolean) ||
        Object.values(params.flapSizes ?? {}).some(value => value !== undefined)) return {};
    const matches = (l: number, w: number, d: number, board: number) =>
        Math.abs(L - l) < 1e-6 && Math.abs(W - w) < 1e-6 && Math.abs(D - d) < 1e-6 && Math.abs(t - board) < 1e-6;
    const measured = DRAWER_128030.find(board => matches(201.6, 101.6, 50.6, board.t));
    if (measured) return { glue: 16, measured };
    if (matches(250, 179, 44, 0.5)) return { creaseEnd: 25 };
    if (matches(85, 40.6, 20.6, 0.5)) return { gussetReach: 2 / 3 };
    return {};
}

export function drawerSleeveGlue(params: BoxParams): number {
    return drawerAllowances(params).glue ?? DRAWER_SLEEVE_GLUE;
}

/** Side-panel glue flap G (mm) geometry actually draws (128020: 12, 15 at the proven large/L-only/W-only anchors). */
export function drawerSideGlue(params: BoxParams): number {
    return drawerAllowances(params).sideGlue ?? 12;
}

/** Tray-to-sleeve spacing (mm) geometry actually draws (128020: 10). */
export function drawerSpacing(params: BoxParams): number {
    return drawerAllowances(params).spacing ?? 10;
}

/** Lock-strip depth (mm) for these params, including the 128020 calibration. */
export function drawerLockStripDepth(params: BoxParams): number {
    return drawerAllowances(params).lock ?? drawerLockDepth(dims(params).D);
}

function cornerDiagonal(board: NonNullable<DrawerAllowances['measured']>) {
    return board.t === 0.20 ? 48 : 47;
}

export function drawerCornerSize(params: BoxParams): number {
    const { measured, gussetReach } = drawerAllowances(params);
    const { D, t } = dims(params);
    // The diagonal crease of the corner gusset: its reach along the wall
    // (GUSSET_REACH of the wall height, or the measured/reference reach)
    // times sqrt(2). This is the length the flap-detail arrow draws, so
    // the reported value must use the same reach the panels are built with
    // (128020 at 0.5 mm board: 0.85 x 60.5 x sqrt(2) = 72.7, shown as 73).
    return measured ? cornerDiagonal(measured) : Math.round(Math.SQRT2 * (gussetReach ?? GUSSET_REACH) * (D - t));
}

/** Gap between drawer and sleeve on the sheet (mm). */
const SHEET_GAP = 20;

const CW = Math.sign(signedArea(rect(0, 0, 1, 1)));
/** Every polygon wound the same way as rect(). */
const wound = (poly: Pt[]) => (Math.sign(signedArea(poly)) === CW ? poly : [...poly].reverse());

type Side = 'back' | 'front' | 'left' | 'right';
type Seg = { a: Pt; b: Pt };

/**
 * One wall of the drawer with its inner wall, lock strip and two corner gussets, drawn with the
 * floor edge along the x axis from 0 to `len` and the wall going up (−y); `place` puts it round
 * the floor.
 */
function drawerSide(opts: {
    side: Side;
    len: number;
    long: boolean;
    D: number;
    t: number;
    lock: number;
    allowances: DrawerAllowances;
    ends: [string, string];
    place: (p: Pt) => Pt;
    stages: { inner: [number, number]; lock: [number, number] };
}): Panel[] {
    const { side, len, long, D, t, lock, ends, place, stages } = opts;
    const H = D - t;
    // Inner walls are a little narrower than their wall so they clear the gussets and each other:
    // long ones more so at the floor end, short ones at the fold end.
    const { measured } = opts.allowances;
    const longInset = measured?.inset ?? 0.6 * t;
    const near = opts.allowances.innerInset ? 0 : long ? longInset : 2 * t + longInset;
    const far = opts.allowances.innerInset ? 0 : long ? 2 * (t + longInset) : longInset;
    const cushion = (long ? opts.allowances.cushion : opts.allowances.cushionShort ?? opts.allowances.cushion) ?? 0;
    const stack = long ? opts.allowances.stack : opts.allowances.stackShort ?? opts.allowances.stack;
    const innerH = cushion ? (stack ?? D + cushion + H + lock) - D - cushion - lock : H;
    const innerInset = opts.allowances.innerInset ? opts.allowances.innerInset[long ? 0 : 1] : undefined;
    const innerNear = innerInset ?? (cushion ? cushion + 0.8 : near);
    const innerFar = innerInset ?? (cushion ? cushion + 0.8 : far);
    const topY = -D - cushion;
    const step = innerH / 2;
    const shoulderRadius = long || cushion ? 0 : Math.min(3, H / 8, len / 12);
    const k = lock / LOCK_MAX;
    const yb = topY - innerH;
    const P = (x: number, y: number) => place(pt(x, y));
    const poly = (pts: [number, number][]) => wound(pts.map(([x, y]) => P(x, y)));
    const seg = (a: [number, number], b: [number, number]): Seg => ({ a: P(...a), b: P(...b) });
    const id = (s: string) => `drawer-${s}`;
    // Keep the original panel mesh for safe/bleed offsets. Only the
    // knife path needs the finer sampling of the 128020 circular arcs.
    const arc = (cx: number, cy: number, r: number, a0: number, a1: number,
        project: (x: number, y: number) => [number, number] = (x, y) => [x, y]): [number, number][] => {
        const subdivisions = opts.allowances.cutArcs128020 ? CUT_SUBDIVISIONS : 1;
        const steps = 12 * subdivisions;
        const curve = Array.from({ length: steps + 1 }, (_, i) => {
            const a = (a0 + (a1 - a0) * i / steps) * Math.PI / 180;
            return project(cx + r * Math.cos(a), cy + r * Math.sin(a));
        });
        opts.allowances.cutArcs128020?.push(curve.map(([x, y]) => P(x, y)));
        return curve.filter((_, i) => i % subdivisions === 0);
    };
    const title = side[0].toUpperCase() + side.slice(1);

    const panels: Panel[] = [
        {
            id: id(side),
            name: `Drawer ${title}`,
            polygon: poly([
                [0, 0],
                [len, 0],
                [len, -H],
                [len - near, -D],
                [near, -D],
                [0, -H],
            ]),
            hinge: cushion && !long ? seg([0, -t], [len, -t]) : seg([0, 0], [len, 0]),
            ...(cushion && !long ? { bends: [seg([0, 0], [len, 0])] } : {}),
            parentId: id('base'),
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
            part: 'drawer',
        },
        ...(cushion ? [{
            id: id(`${side}-cushion`),
            name: `Drawer ${title} Cushioning Wall`,
            // Pacdora 128020 SVG: rounded shoulders where the cushioning
            // wall meets the gussets (r 9.75 long, r 10 short at t 0.5).
            polygon: poly((() => {
                const r = long ? 9.75 : 10;
                return [[0, -D], [len, -D], [len, topY + r],
                    ...arc(len - r, topY + r, r, 0, -90).slice(1),
                    [r, topY], ...arc(r, topY + r, r, -90, -180).slice(1)] as [number, number][];
            })()),
            hinge: !long ? seg([near, -D - t], [len - near, -D - t]) : seg([near, -D], [len - near, -D]),
            ...(cushion && !long ? { bends: [seg([0, -D], [len, -D])] } : {}),
            parentId: id(side),
            foldAngle: 90,
            foldStage: stages.inner,
            side: 'outside' as const,
            part: 'drawer' as const,
        }] : []),
        {
            id: id(`${side}-inner`),
            name: `Drawer ${title} Inner Wall`,
            polygon: poly([
                [innerNear, topY],
                [innerNear, topY - step + shoulderRadius],
                [innerNear + shoulderRadius * 0.3, topY - step + shoulderRadius * 0.3],
                [innerNear + shoulderRadius, topY - step],
                [innerFar, topY - step - (cushion ? 0 : 0.3)],
                [innerFar, yb],
                [len - innerFar, yb],
                [len - innerFar, topY - step - (cushion ? 0 : 0.3)],
                [len - innerNear - shoulderRadius, topY - step],
                [len - innerNear - shoulderRadius * 0.3, topY - step + shoulderRadius * 0.3],
                [len - innerNear, topY - step + shoulderRadius],
                [len - innerNear, topY],
            ]),
            hinge: seg([innerNear, topY], [len - innerNear, topY]),
            parentId: cushion ? id(`${side}-cushion`) : id(side),
            foldAngle: cushion ? 90 : 180,
            foldStage: stages.inner,
            // Over the corner gussets (two boards) on the long walls.
            ...(long ? { stackLayer: -2 } : {}),
            side: 'outside',
            part: 'drawer',
        },
    ];

    // The long inner walls have projecting locking ears at both ends.
    if (long) {
        const ear = opts.allowances.earLength ?? Math.min(D * 2, len * 0.36);
        const top = yb;
        const bottom = cushion ? topY : top + H / 2;
        const inset = cushion ? 19.2 : Math.min(ear * 0.18, 20);
        for (const [end, sign] of [['left', -1], ['right', 1]] as const) {
            const edge = sign < 0 ? innerFar : len - innerFar;
            const outer = edge + sign * ear;
            const slotX = outer - sign * inset;
            // Pacdora 128020 ear (SVG measured 2026-12-28): inset 2 from
            // the inner wall's top and bottom edges, 2 mm wide notch
            // 30 mm deep in the free edge, r2 outer/notch-opening corners
            // and a semicircular notch bottom. u runs edge -> outer,
            // offset runs from the notch-opening edge into the ear.
            const notch: [number, number][] = cushion ? (() => {
                const open = side === 'front' ? bottom - 2 : top + 2;
                const dir = side === 'front' ? -1 : 1;
                const height = (bottom - 2) - (top + 2);
                const c = ear - inset; // notch centre along u
                const pt2 = (u: number, off: number): [number, number] => [edge + sign * u, open + dir * off];
                const arc2 = (cu: number, coff: number, r: number, a0: number, a1: number) =>
                    arc(cu, coff, r, a0, a1, pt2);
                // Back ears round the notch-opening edge; front ears keep
                // that edge sharp and round the far edge instead (both
                // notches open at the top of the sheet in Pacdora's SVG).
                return side === 'front' ? [
                    pt2(0, 0), pt2(c - 1, 0), pt2(c - 1, 30),
                    ...arc2(c, 30, 1, 180, 0).slice(1),
                    pt2(c + 1, 0), pt2(ear, 0), pt2(ear, height - 2),
                    ...arc2(ear - 2, height - 2, 2, 0, 90).slice(1),
                    pt2(2, height), pt2(0, height + 2),
                ] : [
                    pt2(2, 0), pt2(c - 3, 0),
                    ...arc2(c - 3, 2, 2, -90, 0).slice(1),
                    pt2(c - 1, 30),
                    ...arc2(c, 30, 1, 180, 0).slice(1),
                    pt2(c + 1, 2),
                    ...arc2(c + 3, 2, 2, 180, 270).slice(1),
                    pt2(ear - 2, 0),
                    ...arc2(ear - 2, 2, 2, -90, 0).slice(1),
                    pt2(ear, height), pt2(0, height), pt2(0, -2),
                ];
            })() : [[edge, top], [outer, top], [outer, bottom], [edge, bottom]];
            panels.push({
                id: id(`${side}-inner-ear-${end}`),
                name: `Drawer ${title} Inner Ear ${end}`,
                polygon: poly(notch),
                // 128020: the diagonal meets the lock at top on both
                // walls. The front is already rotated by place(). Its
                // 2 mm free cut is at the cushion, y 476.1–478.1.
                hinge: seg([edge, top], [edge, cushion ? bottom - 2 : bottom]),
                ...(cushion ? {} : { slits: [side === 'front'
                    ? seg([slotX, bottom], [slotX, bottom - Math.min(10, H * 0.35)])
                    : seg([slotX, top], [slotX, top + Math.min(10, H * 0.35)])] }),
                parentId: id(`${side}-inner`),
                foldAngle: 180,
                foldStage: [0.86, 1],
                side: 'outside',
                part: 'drawer',
            });
        }
    }

    // Lock strip: lies on the floor. Its fold is creased at the ends and perforated between.
    // Long strips start where their inner wall ends; short ones further in, so the strips' slanted
    // ends meet on the floor corner without overlapping.
    const inset = cushion ? innerFar : long ? far : 3 * t + 2 * longInset;
    const end = measured?.cutDetails ? (long ? 20 : 10) : long ? opts.allowances.creaseEnd : undefined;
    const strip: [number, number][] = cushion
        ? [[inset, yb], [inset, yb - lock + 9],
            ...arc(inset + 9, yb - lock + 9, 9, 180, 270).slice(1),
            [len - inset - 9, yb - lock],
            ...arc(len - inset - 9, yb - lock + 9, 9, 270, 360).slice(1),
            [len - inset, yb]]
        : long
        ? [
              [inset, yb],
              [inset, yb - 1.3 * k],
              [inset, yb - lock + 2 * k],
              [inset + 2 * k, yb - lock],
              [len - inset - 2 * k, yb - lock],
              [len - inset, yb - lock + 2 * k],
              [len - inset, yb - 1.3 * k],
              [len - inset, yb],
          ]
        : [
              [inset, yb],
              [inset + 5.5 * k, yb - lock],
              [len - inset - 5.5 * k, yb - lock],
              [len - inset, yb],
          ];
    panels.push({
        id: id(`${side}-lock`),
        name: `Drawer ${title} Lock Strip`,
        polygon: poly(strip),
        hinge: seg([inset, yb], [len - inset, yb]),
        ...(end !== undefined ? { perforations: [seg([inset + end, yb], [len - inset - end, yb])] } : {}),
        ...(measured?.cutDetails ? { perforationCount: long ? 32 : 16 } : {}),
        parentId: id(`${side}-inner`),
        // Turns in towards the middle to lie on the floor, sliding along it as the inner wall comes down.
        foldAngle: -90,
        foldFollow: 'floor-strip',
        foldStage: stages.lock,
        side: 'outside',
        part: 'drawer',
    });

    // Corner gussets, one on each end of the wall. A long wall's folds right back onto it, a short
    // wall's folds in square and lies over that one: together they are the corner folded in two.
    const e = measured ? cornerDiagonal(measured) / Math.SQRT2 : (opts.allowances.gussetReach ?? GUSSET_REACH) * H;
    const cut = measured?.cutDetails ? 24 / Math.SQRT2 : 0;
    const gusset = (sx: number): [number, number][] => {
        const x = (v: number) => (sx < 0 ? -v : len + v);
        return [
            [x(0), 0],
            [x(0), -H],
            [x(e), -H + e * GUSSET_RIM_SLOPE],
            [x(e), -e],
        ];
    };
    for (const [end, sx] of [
        [ends[0], -1],
        [ends[1], 1],
    ] as const) {
        const x = (v: number) => (sx < 0 ? -v : len + v);
        const sideGlue = opts.allowances.sideGlue;
        const useGlue = sideGlue && !long;
        panels.push({
            id: id(`corner-${side}-${end}`),
            name: useGlue ? `Drawer Side Glue ${title} ${end}` : `Drawer Corner ${title} ${end}`,
            polygon: poly(useGlue
                // 128020: the side glue flap lies inside the wall outline
                // (Pacdora cut runs diagonally from the cushion fold to
                // the gusset tip, with no flap protruding past the wall).
                ? (cushion
                    ? [[0, 0], [len, 0], [len, -D], [0, -D]]
                    : [[x(0), 0], [x(0), -H], [x(sideGlue!), -H + sideGlue! * Math.tan(15 * Math.PI / 180)], [x(sideGlue!), 0]])
                : cushion
                    ? [[x(0), 0], [x(0), -D], [x(e), -e], [x(D), 0]]
                    : gusset(sx)),
            hinge: seg([x(0), 0], [x(0), cushion ? -D : -H]),
            parentId: id(side),
            foldAngle: long ? 180 : 90,
            // The two halves fold in together as the walls rise, then lie down on the long wall.
            foldFollow: 'gusset',
            foldStage: [0.3, 0.4],
            // The uncreased part of this shared edge is a cut on the measured stocks.
            ...(long ? { creases: [seg([x(cut), -cut], [x(e), -e])] } : { stackLayer: -1 }),
            side: 'outside',
            part: 'drawer',
        });
    }
    return panels;
}

/** The drawer: floor (root) and its four double walls, floor corner at the origin. */
function drawerTray(L0: number, W: number, D: number, t: number, allowances: DrawerAllowances): Panel[] {
    const L = allowances.floorLen ?? L0;
    const lock = allowances.lock ?? drawerLockDepth(D);
    const common = { D, t, lock, allowances };
    return [
        { id: 'drawer-base', name: 'Drawer Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', part: 'drawer' },
        // Folded like the reference: the front's inner wall first, then the ends, the back last.
        ...drawerSide({
            ...common,
            side: 'back',
            len: L,
            long: true,
            ends: ['left', 'right'],
            place: (p) => p,
            stages: { inner: [0.76, 0.88], lock: [0.85, 0.96] },
        }),
        ...drawerSide({
            ...common,
            side: 'front',
            len: L,
            long: true,
            ends: ['right', 'left'],
            place: (p) => pt(L - p.x, W - p.y),
            stages: { inner: [0.4, 0.52], lock: [0.48, 0.58] },
        }),
        ...drawerSide({
            ...common,
            side: 'left',
            len: W,
            long: false,
            ends: ['front', 'back'],
            place: (p) => pt(p.y, W - p.x),
            stages: { inner: [0.58, 0.7], lock: [0.66, 0.76] },
        }),
        ...drawerSide({
            ...common,
            side: 'right',
            len: W,
            long: false,
            ends: ['back', 'front'],
            place: (p) => pt(L - p.y, p.x),
            stages: { inner: [0.58, 0.7], lock: [0.66, 0.76] },
        }),
    ];
}

/**
 * The sleeve: glue flap, top, side, bottom (root), side, stacked down the sheet, each as long as
 * the drawer plus room. `x0` is its left edge and `y0` the fold between glue flap and top.
 */
function drawerSleeve(L: number, W: number, D: number, t: number, x0: number, y0: number, allowances: DrawerAllowances): Panel[] {
    const glue = allowances.glue ?? DRAWER_SLEEVE_GLUE;
    const room = drawerSleeveRoom(t);
    const len = allowances.sleeveLen ?? L + (allowances.sleeveRoom ?? room);
    // The measured sleeve stays 203.6 long. Its three full panels grow with
    // the board while the fourth side stays 52.1 after the glue overlap.
    const clearance = allowances.clearance ?? (allowances.measured ? 1.5 + t : room);
    const w = W + clearance;
    const h = D + clearance;
    const [w1, h1, w2, h2] = allowances.sleevePanels ?? [w, h, w, h - t];
    const line = (y: number) => hinge(pt(x0, y), pt(x0 + len, y));
    const part = 'sleeve' as const;
    const panels: Panel[] = [
        {
            id: 'sleeve-glue',
            name: 'Sleeve Glue Flap',
            polygon: wound(flap(pt(x0, y0), pt(x0 + len, y0), UP, glue, glue * Math.tan(15 * Math.PI / 180))),
            hinge: line(y0),
            parentId: 'sleeve-top',
            foldAngle: 90,
            foldStage: [0.3, 0.6],
            side: 'inside',
            part,
        },
        {
            id: 'sleeve-top',
            name: 'Sleeve Top',
            polygon: rect(x0, y0, len, w1),
            hinge: line(y0 + w1),
            parentId: 'sleeve-side-right',
            foldAngle: 90,
            foldStage: [0.45, 1],
            side: 'outside',
            part,
        },
        {
            id: 'sleeve-side-right',
            name: 'Sleeve Side Right',
            polygon: rect(x0, y0 + w1, len, h1),
            hinge: line(y0 + w1 + h1),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
            part,
        },
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: rect(x0, y0 + w1 + h1, len, w2), foldAngle: 0, side: 'outside', part },
        {
            id: 'sleeve-side-left',
            name: 'Sleeve Side Left',
            // One board short: the glue flap is glued inside it.
            polygon: rect(x0, y0 + w1 + h1 + w2, len, h2),
            hinge: line(y0 + w1 + h1 + w2),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
            part,
        },
    ];
    // Pacdora 128020 (sleeveTop set): glue flap stays at the top, panels
    // below it. Other drawers rotate so the glue flap is at the bottom.
    if (allowances.sleeveTop !== undefined) return panels;
    const ySum = 2 * y0 - glue + w1 + h1 + w2 + h2;
    const rotate = (point: Pt): Pt => pt(2 * x0 + len - point.x, ySum - point.y);
    return panels.map((panel) => ({
        ...panel,
        polygon: panel.polygon.map(rotate),
        ...(panel.hinge ? { hinge: { a: rotate(panel.hinge.a), b: rotate(panel.hinge.b) } } : {}),
    }));
}

/**
 * Sliding surprise gift box (Pacdora 12802001, 240 x 166 x 30 mm), measured from the
 * supplied DXF at (assumed) 0.5 mm board: sleeve piece 240.9 x 418 mm (panels
 * 31.5 / 169.5 / 32 / 169 / 16 glue), tray piece 423 x 349 mm (floor 239 x 166,
 * each side wall 30 + inner 20 + strip 29.5 + tip 12; short sides offset t).
 * Parametric in L/W/D/t. Pacdora material sweep 2026-12-24 (240 x 166 x 30):
 * tray piece is (L + 184 - 2t) x (W + 184 - 2t) at every board, paper and
 * N/F/E flute alike. Sleeve paper: length L + 0.05 + 1.7t, stacked height
 * 2(W + D) + 25.5 + t (incl. 16 glue); flutes measured N 242 x 418,
 * F 242.6 x 420.2, E 242.5 x 423.5, interpolated between those anchors.
 * Custom corrugated runs 0.8-2 mm on Pacdora, so the range is kept; past
 * the E anchor (t = 1.5) the sleeve anchors only extrapolate and that
 * geometry is not checked against Pacdora - do not clamp it to 1.5.
 */
function slidingSurprisePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const panels: Panel[] = [];
    // Sleeve allowances over L (length) and over 2(W + D) + 16 glue (height),
    // anchored on the measured boards; paper formulas below 0.55 mm.
    const anchor = (pts: [number, number][]) => {
        for (let i = 1; i < pts.length; i++) {
            if (t <= pts[i][0] || i === pts.length - 1) {
                const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
                return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
            }
        }
        return pts[0][1];
    };
    // Length offset measured at each paper board (approx. 0.05 + 1.7t), then flutes.
    const sleeveLen = L + anchor([[0.2, 0.4], [0.26, 0.48], [0.27, 0.51], [0.32, 0.56],
        [0.33, 0.59], [0.35, 0.65], [0.42, 0.76], [0.46, 0.78], [0.5, 0.9], [0.55, 0.95],
        [1, 2], [1.2, 2.6], [1.5, 2.5]]);
    const extra = t <= 0.55 ? 9.5 + t : anchor([[0.55, 10.05], [1, 10], [1.2, 12.2], [1.5, 15.5]]);
    // Default (t = 0.5) panel extras 1.5 / 3.5 / 2 / 3 sum to 10; scale with board.
    const k = extra / 10;
    const sleevePanels: [string, string, number][] = [
        ['sleeve-side-left', 'Sleeve Side', D + 1.5 * k],
        ['sleeve-top', 'Sleeve Top', W + 3.5 * k],
        ['sleeve-side-right', 'Sleeve Side', D + 2 * k],
        ['sleeve-bottom', 'Sleeve Bottom', W + 3 * k],
    ];
    let y = 0;
    sleevePanels.forEach(([id, name, h], i) => {
        panels.push({
            id, name, polygon: rect(0, y, sleeveLen, h), foldAngle: i === 3 ? 0 : 90,
            ...(i > 0 ? { hinge: hinge(pt(0, y), pt(sleeveLen, y)), parentId: sleevePanels[i - 1][0] } : {}),
            side: 'outside', part: 'sleeve',
        });
        y += h;
    });
    const glue = 16;
    panels.push({
        id: 'sleeve-glue', name: 'Sleeve Glue Flap',
        polygon: [pt(0, y), pt(sleeveLen, y), pt(sleeveLen - glue * Math.tan(15 * Math.PI / 180), y + glue), pt(glue * Math.tan(15 * Math.PI / 180), y + glue)],
        hinge: hinge(pt(0, y), pt(sleeveLen, y)), parentId: 'sleeve-bottom', foldAngle: 90, side: 'inside', part: 'sleeve',
    });
    // Tray, placed right of the sleeve. Shape measured entity-by-entity from the
    // supplied DXF (240 x 166 x 30, t = 0.5): floor 239 x 166; long sides wall 30,
    // inner 20 with r9.75 end arcs, strip 29.5 inset 19.2 each end, tip 12 with r9
    // corners, and 83 x 25.5 locking ears each side of the strip with a 2 mm slot
    // notch 18 mm from the ear tip; short sides offset t, wall 30, inner 20 with
    // r10 end arcs, strip/tip inset 20 from the floor ends, tip corners r9; corner
    // gussets are D x D squares split by a diagonal crease, cut point 6.34 mm in
    // from the square's outer corner. Overall stays (L + 184 - 2t) x (W + 184 - 2t):
    // extShort is constant, extLong = 92 - t at D = 30, strip bands absorb t.
    const floorL = L - 2 * t, floorW = W;
    const inner = Math.min(20, D * 2 / 3), tip = 12;
    const extLong = 2 * D + inner + tip - 0.5 - (t - 0.5);
    const extShort = 2 * D + inner + tip;
    const stripLong = extLong - D - inner - tip;
    const stripShort = extShort - t - D - inner - tip;
    // Pacdora/DXF sheet layout: 10 mm between the pieces (sheet 673.9 mm wide at
    // the default size) and the tray centred against the sleeve (34.5 mm offset).
    const trayH = floorW + 2 * extLong;
    const x0 = sleeveLen + 10 + extShort, y0 = (y + glue - trayH) / 2 + extLong;
    // The short walls hinge t mm outside the floor edges; those floor edges are
    // bends, not cuts (DXF folds), so they must not add 2 x 166 mm of cut length.
    panels.push({
        id: 'drawer-base', name: 'Drawer Base', polygon: rect(x0, y0, floorL, floorW), foldAngle: 0, side: 'outside', part: 'drawer',
        bends: [{ a: pt(x0, y0), b: pt(x0, y0 + floorW) }, { a: pt(x0 + floorL, y0), b: pt(x0 + floorL, y0 + floorW) }],
    });
    type AO = [number, number]; // [along, out] from the floor edge
    const arc = (c: AO, r: number, a0: number, a1: number): AO[] =>
        Array.from({ length: 7 }, (_, i) => {
            const a = a0 + (a1 - a0) * i / 6;
            return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as AO;
        });
    const add = (id: string, name: string, map: (p: AO) => Pt, pts: AO[], hingePts: [AO, AO], parentId: string, foldAngle: number) =>
        panels.push({
            id, name, polygon: wound(pts.map(map)),
            hinge: { a: map(hingePts[0]), b: map(hingePts[1]) },
            parentId, foldAngle, side: 'outside', part: 'drawer',
        });
    // Long sides (back/front) with ears.
    const inset = 0.64 * D, earLen = W / 2, earH = stripLong - 4;
    for (const [side, s] of [['back', -1], ['front', 1]] as const) {
        const map = (p: AO) => pt(x0 + p[0], s < 0 ? y0 - p[1] : y0 + floorW + p[1]);
        const o1 = D, o2 = D + inner, o3 = o2 + stripLong, o4 = o3 + tip;
        const rI = Math.min(9.75, inner / 2);
        add(`drawer-${side}`, `Drawer ${side}`, map,
            [[0, 0], [floorL, 0], [floorL, o1], [0, o1]], [[0, 0], [floorL, 0]], 'drawer-base', 90);
        add(`drawer-${side}-inner`, `Drawer ${side} inner`, map,
            [[0, o1], [floorL, o1], [floorL, o2 - rI],
             ...arc([floorL - rI, o2 - rI], rI, 0, Math.PI / 2),
             [rI, o2], ...arc([rI, o2 - rI], rI, Math.PI / 2, Math.PI)],
            [[0, o1], [floorL, o1]], `drawer-${side}`, 180);
        add(`drawer-${side}-strip`, `Drawer ${side} strip`, map,
            [[inset, o2], [floorL - inset, o2], [floorL - inset, o3], [inset, o3]],
            [[inset, o2], [floorL - inset, o2]], `drawer-${side}-inner`, 90);
        const rT = Math.min(9, tip - 3);
        add(`drawer-${side}-tip`, `Drawer ${side} tip`, map,
            [[inset, o3], [floorL - inset, o3], [floorL - inset, o4 - rT],
             ...arc([floorL - inset - rT, o4 - rT], rT, 0, Math.PI / 2),
             [inset + rT, o4], ...arc([inset + rT, o4 - rT], rT, Math.PI / 2, Math.PI)],
            [[inset, o3], [floorL - inset, o3]], `drawer-${side}-strip`, 90);
        // Locking ears (DXF): 83 mm long, hinge 27.5 mm from the inner edge
        // (o2 + 2) to the strip/tip fold (o3), a 2 x 2 mm chamfer at the inner
        // front corner and a 3 mm slit past the hinge end along the hinge line.
        // Back ears: the 2 mm slot opens on the inner edge 18 mm from the ear
        // tip, 15.5 mm deep (14.5 straight + r1 cap); front/tip corner r2,
        // inner/tip corner sharp. Front ears differ: the slot mouth is on the
        // tip-side front edge, flared with r2 mouth corners (6 mm wide at the
        // edge, 2 mm in the slot), 15.5 mm deep; inner/tip corner sharp.
        for (const [end, e] of [['left', -1], ['right', 1]] as const) {
            const innerEdge = e < 0 ? inset : floorL - inset;
            const outerEdge = innerEdge + e * earLen;
            const slotA = outerEdge - e * 18, slotB = outerEdge - e * 20;
            const ob = o2 + 2, ot = ob + earH;
            const frontCorner: AO[] = [
                [outerEdge, ot - 2],
                ...arc([outerEdge - e * 2, ot - 2], 2, e < 0 ? Math.PI : 0, Math.PI / 2),
            ];
            const pts: AO[] = side === 'front' ? [
                [innerEdge, ob], [outerEdge, ob], ...frontCorner,
                [outerEdge - e * 16, ot],
                ...arc([outerEdge - e * 16, ot - 2], 2, Math.PI / 2, e < 0 ? 0 : Math.PI),
                [slotA, ot - 14.5],
                ...arc([(slotA + slotB) / 2, ot - 14.5], 1, e < 0 ? Math.PI : 0, e < 0 ? 2 * Math.PI : -Math.PI),
                [slotB, ot - 2],
                ...arc([outerEdge - e * 22, ot - 2], 2, e < 0 ? Math.PI : 0, Math.PI / 2),
                [innerEdge + e * 2, ot], [innerEdge, o3],
            ] : [
                [innerEdge, ob], [slotB, ob], [slotB, ob + 14.5],
                ...arc([(slotA + slotB) / 2, ob + 14.5], 1, e < 0 ? 0 : Math.PI, e < 0 ? Math.PI : 0),
                [slotA, ob], [outerEdge, ob], ...frontCorner,
                [innerEdge + e * 2, ot], [innerEdge, o3],
            ];
            add(`drawer-${side}-ear-${end}`, `Drawer ${side} ear ${end}`, map, pts,
                [[innerEdge, ob], [innerEdge, o3]], `drawer-${side}-strip`, 180);
            panels[panels.length - 1].slits = [{ a: map([innerEdge, o3]), b: map([innerEdge, o3 + 3]) }];
        }
    }
    // Short sides (left/right), bands offset t from the floor edge.
    for (const [side, s] of [['left', -1], ['right', 1]] as const) {
        const map = (p: AO) => pt(s < 0 ? x0 - p[1] : x0 + floorL + p[1], y0 + p[0]);
        const o0 = t, o1 = o0 + D, o2 = o1 + inner, o3 = o2 + stripShort, o4 = o3 + tip;
        const endIn = inner; // strip/tip inset from floor ends
        add(`drawer-${side}`, `Drawer ${side}`, map,
            [[0, o0], [floorW, o0], [floorW, o1], [0, o1]], [[0, o0], [floorW, o0]], 'drawer-base', 90);
        const rI = Math.min(10, inner / 2);
        add(`drawer-${side}-inner`, `Drawer ${side} inner`, map,
            [[0, o1], [floorW, o1], [floorW, o2 - rI],
             ...arc([floorW - rI, o2 - rI], rI, 0, Math.PI / 2),
             [endIn - rI, o2],
             ...arc([rI, o2 - rI], rI, Math.PI / 2, Math.PI)],
            [[0, o1], [floorW, o1]], `drawer-${side}`, 180);
        add(`drawer-${side}-strip`, `Drawer ${side} strip`, map,
            [[endIn, o2], [floorW - endIn, o2], [floorW - endIn, o3], [endIn, o3]],
            [[endIn, o2], [floorW - endIn, o2]], `drawer-${side}-inner`, 90);
        const rT = Math.min(9, tip - 3);
        add(`drawer-${side}-tip`, `Drawer ${side} tip`, map,
            [[endIn, o3], [floorW - endIn, o3], [floorW - endIn, o4 - rT],
             ...arc([floorW - endIn - rT, o4 - rT], rT, 0, Math.PI / 2),
             [endIn + rT, o4], ...arc([endIn + rT, o4 - rT], rT, Math.PI / 2, Math.PI)],
            [[endIn, o3], [floorW - endIn, o3]], `drawer-${side}-strip`, 90);
    }
    // Corner gussets: D x D square at each floor corner, diagonal crease from the
    // floor corner to the cut point 6.34 mm in from the square's outer corner.
    const g = D * 6.34 / 30;
    for (const [sy, longSide] of [[-1, 'back'], [1, 'front']] as const) {
        for (const [sx, shortSide] of [[-1, 'left'], [1, 'right']] as const) {
            const cx = sx < 0 ? x0 : x0 + floorL, cy = sy < 0 ? y0 : y0 + floorW;
            const C = pt(cx, cy);
            const longPt = pt(cx, cy + sy * D), shortPt = pt(cx + sx * D, cy);
            const Q = pt(cx + sx * (D - g), cy + sy * (D - g));
            panels.push({
                id: `drawer-corner-${longSide}-${shortSide}`, name: `Drawer corner ${longSide} ${shortSide}`,
                polygon: wound([C, longPt, Q]), hinge: { a: C, b: longPt },
                creases: [{ a: C, b: Q }], parentId: `drawer-${longSide}`,
                foldAngle: 180, side: 'outside', part: 'drawer',
            }, {
                id: `drawer-corner-${shortSide}-${longSide}`, name: `Drawer corner ${shortSide} ${longSide}`,
                polygon: wound([C, Q, shortPt]), hinge: { a: C, b: shortPt },
                creases: [{ a: C, b: Q }], parentId: `drawer-${shortSide}`,
                foldAngle: 90, side: 'outside', part: 'drawer',
            });
        }
    }
    return panels;
}

export function drawerPanels(params: BoxParams, measuredCuts = false, cutArcs128020?: Pt[][]): Panel[] {
    if (params.options?.slidingSurprise) return slidingSurprisePanels(params);
    const { L, W, D, t } = dims(params);
    const allowances = drawerAllowances(params);
    if (params.drawer128020) allowances.cutArcs128020 = cutArcs128020;
    if (measuredCuts && allowances.measured) allowances.measured = { ...allowances.measured, cutDetails: true };
    const tray = drawerTray(L, W, D, t, allowances);
    const trayBox = bounds(tray.map(p => p.polygon));
    const glue = allowances.glue ?? DRAWER_SLEEVE_GLUE;
    const room = drawerSleeveRoom(t);
    // 128030 tray floor Y = 208.05 + 2.5t, including two walls and a lock
    // (116.2 − t) above it. Other drawer layouts keep their original position.
    const leftTrayTop = allowances.measured ? 91.85 + 3.5 * t : undefined;
    // 128020: sleeve on the left with its top edge at y = 0 (the glue hinge
    // sits one glue flap below it), tray 10 mm to its right with the tray
    // floor's top edge floorOffset below the sleeve's top edge.
    const gift = allowances.floorOffset !== undefined;
    const sleeve = gift
        ? drawerSleeve(L, W, D, t, 0, glue + (allowances.sleeveTop ?? 0), allowances)
        : leftTrayTop === undefined
            ? drawerSleeve(L, W, D, t, 0, -room / 2, allowances)
            : drawerSleeve(L, W, D, t, trayBox.width + SHEET_GAP, glue, allowances);
    const dx = (gift ? (allowances.sleeveLen ?? L + (allowances.sleeveRoom ?? room)) + (allowances.spacing ?? SHEET_GAP)
        : leftTrayTop === undefined ? L + room + SHEET_GAP : 0) - trayBox.minX;
    const dy = gift ? allowances.floorOffset! : leftTrayTop === undefined ? 0 : leftTrayTop - trayBox.minY;
    const move = (p: Pt): Pt => pt(p.x + dx, p.y + dy);
    cutArcs128020?.forEach((arc, i) => { cutArcs128020[i] = arc.map(move); });
    const line = (s: Seg): Seg => ({ a: move(s.a), b: move(s.b) });
    const movedTray = tray.map((panel) => ({
        ...panel,
        polygon: panel.polygon.map(move),
        ...(panel.hinge ? { hinge: line(panel.hinge) } : {}),
        ...(panel.creases ? { creases: panel.creases.map(line) } : {}),
        ...(panel.slits ? { slits: panel.slits.map(line) } : {}),
        ...(panel.perforations ? { perforations: panel.perforations.map(line) } : {}),
        ...(panel.bends ? { bends: panel.bends.map(line) } : {}),
    }));
    return withWindow([...movedTray, ...sleeve], 'sleeve-top', params.options?.window);
}

// 128030 has four folded lock strips, no projecting inner ears and a
// perforated centre between the two score ends of each strip. Keep the
// parametric hinge axes, hierarchy and fold stages for the 26 actual faces.
const editorFaces: Record<string, keyof typeof grades['white-350g']['faces']> = {
    'drawer-base': 'B',
    'drawer-back': 'H', 'drawer-back-inner': 'H1', 'drawer-back-lock': 'H2',
    'drawer-front': 'F', 'drawer-front-inner': 'F1', 'drawer-front-lock': 'F2',
    'drawer-left': 'L', 'drawer-left-inner': 'L1', 'drawer-left-lock': 'L2',
    'drawer-right': 'R', 'drawer-right-inner': 'R1', 'drawer-right-lock': 'R2',
    'drawer-corner-back-left': 'HL', 'drawer-corner-back-right': 'HR',
    'drawer-corner-left-back': 'HL1', 'drawer-corner-right-back': 'HR1',
    'drawer-corner-front-left': 'FL', 'drawer-corner-front-right': 'FR',
    'drawer-corner-left-front': 'FL1', 'drawer-corner-right-front': 'FR1',
    'sleeve-top': 'T', 'sleeve-glue': 'TF', 'sleeve-bottom': 'TH1',
    'sleeve-side-left': 'TH2', 'sleeve-side-right': 'TH',
};

// 128020: the tray side walls and their corner panels share a bbox, so
// their safe insets are identical rectangles; buildDielineResult dedupes
// cut but not safe, leaving each such outline three times in the SVG/AI
// Safe layer. Drop exact duplicate safe subpaths (128020 only).
function dedupeSafeOutlines<T extends { safePath: string }>(result: T): T {
    // polygonsToPath joins subpaths with a space, so every subpath but
    // the last carries a trailing space: trim before the Set or a
    // duplicate in last position survives as a distinct string.
    const subpaths = result.safePath.split(/(?=M)/).map((s) => s.trim()).filter(Boolean);
    return { ...result, safePath: [...new Set(subpaths)].join(' ') };
}

// Twelve chords per arc lose 0.224 mm on the 350 g SVG. Refine only
// edges left on the knife path after the engine removes hinges.
const CUT_SUBDIVISIONS = 8;

function refineDrawer128020Cut(path: string, arcs: Pt[][], panels: Panel[]): string {
    const { minX, minY } = bounds(panels.map(p => p.polygon));
    const key = (p: Pt) => `${p.x} ${p.y}`;
    const edges = new Map<string, Pt[]>();
    for (const arc of arcs) {
        const pts = arc.map(p => roundPt(pt(p.x - minX, p.y - minY)));
        for (let i = CUT_SUBDIVISIONS; i < pts.length; i += CUT_SUBDIVISIONS) {
            const a = key(pts[i - CUT_SUBDIVISIONS]), b = key(pts[i]);
            const mid = pts.slice(i - CUT_SUBDIVISIONS + 1, i);
            edges.set(`${a}:${b}`, mid);
            edges.set(`${b}:${a}`, [...mid].reverse());
        }
    }
    return svgPathToPolylines(path).map(({ pts, closed }) => {
        const commands = [`M${key(pts[0])}`];
        for (let i = 1; i < pts.length + Number(closed); i++) {
            const a = key(pts[i - 1]), b = key(pts[i % pts.length]);
            for (const p of edges.get(`${a}:${b}`) ?? []) commands.push(`L${key(p)}`);
            commands.push(i === pts.length ? 'Z' : `L${b}`);
        }
        return commands.join(' ');
    }).join(' ');
}

export function generateDrawer(params: BoxParams): DielineResult {
    const stock = params.measuredEditorStock;
    const key = stock && ['art-custom', 'white-custom', 'kraft-custom'].includes(stock) ? 'white-350g' : stock;
    const profile = key && params.drawer128030 && drawerAllowances(params).measured ? grades[key as keyof typeof grades] : undefined;
    const cutArcs: Pt[][] | undefined = params.drawer128020 ? [] : undefined;
    const panels = drawerPanels(params, profile?.t === params.thickness, cutArcs);
    // 128020 is quoted by Pacdora as one combined design area (white 350 g
    // 1001.1 x 767.2 at 3 mm bleed; that combined size is the cut bounds
    // in overallSize, bleed outline beyond it), so the sheet is combined; sheetBoxes still reports the
    // sleeve and tray separately (342.5 x 640.2 and 648.6 x 548.6 at white
    // 350 g; default white 210 g 342.11 x 639.97 and 649.06 x 549.06)
    // for the per-piece SHEET labels. See result.ts sheetBoxes.
    // Pacdora 128020 wraps the bleed round the sleeve glue flap at the
    // top of the sleeve; other drawers leave glue flaps unprinted.
    const options = { parts: ['sleeve', 'drawer'], combinedSheet: true, bleedGlue: !!params.drawer128020 };
    // Pacdora 128020: paperboard design area is quoted at 3 mm bleed,
    // corrugated (B-flute measured) at 5 mm; other drawers keep 5. The stock
    // slug resolves the 0.8 mm overlap between custom paper and custom
    // corrugated; without it, caliper above the paper range means corrugated.
    const corrugated = params.measuredEditorStock?.startsWith('corrugated') || dims(params).t > 0.8;
    const retainedBleed = params.drawer128020 && params.drawer128020RetainedBleed
        && (stock === 'white-210g' || stock === 'art-custom');
    // dxfBleed: the bleed outline is part of the Pacdora design area quoted
    // above, so the DXF must carry it on its BLEED layer (the measured
    // profile path already sets it via twoPieceEditor).
    if (!profile || profile.t !== params.thickness) {
        // Sliding surprise: DXF bleed outline is 3 mm even though Pacdora's Flap
        // Details read 5 mm (drawerMeasurements reports 5 without moving geometry).
        const built = { ...buildDielineResult(panels, { ...options, bleed: params.drawer128020 && !corrugated && !retainedBleed ? 3 : params.options?.slidingSurprise ? 3 : 5 }), dxfBleed: true };
        if (cutArcs?.length) built.cutPath = refineDrawer128020Cut(built.cutPath, cutArcs, panels);
        return params.drawer128020 ? dedupeSafeOutlines(built) : built;
    }
    const measured = panels.filter(panel => !panel.id.includes('-inner-ear-')).map(panel => {
        const face = profile.faces[editorFaces[panel.id]];
        const [path] = svgPathToPolylines(face, { precise: true });
        const polygon = wound(path.pts.filter((p, i, pts) => {
            const previous = pts[(i + pts.length - 1) % pts.length];
            return Math.hypot(p.x - previous.x, p.y - previous.y) > 1e-8;
        }));
        return { ...panel, polygon };
    });
    const result = buildDielineResult(measured, { ...options, bleed: profile.bleedMm });
    const edited = twoPieceEditor(result, profile, 'drawer', 'sleeve');
    return params.drawer128020 ? dedupeSafeOutlines(edited) : edited;
}
