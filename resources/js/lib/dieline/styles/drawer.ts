import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, signedArea } from '../geometry';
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

type DrawerAllowances = { glue?: number; gussetReach?: number; creaseEnd?: number; measured?: typeof DRAWER_128030[number] };

/** Keep the two legacy drawer references separate from Pacdora 128030.
 * See docs/pacdora-reverse-engineering/two-piece-paperboard.md for the source of each allowance.
 */
function drawerAllowances(params: BoxParams): DrawerAllowances {
    const { L, W, D, t } = dims(params);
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

function cornerDiagonal(board: NonNullable<DrawerAllowances['measured']>) {
    return board.t === 0.20 ? 48 : 47;
}

export function drawerCornerSize(params: BoxParams): number {
    const { measured } = drawerAllowances(params);
    const { D, t } = dims(params);
    return measured ? cornerDiagonal(measured) : Math.round(Math.SQRT2 * 2 * (D - t) / 3);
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
    const near = long ? longInset : 2 * t + longInset;
    const far = long ? 2 * (t + longInset) : longInset;
    const step = H / 2;
    const shoulderRadius = long ? 0 : Math.min(3, H / 8, len / 12);
    const k = lock / LOCK_MAX;
    const yb = -D - H;
    const P = (x: number, y: number) => place(pt(x, y));
    const poly = (pts: [number, number][]) => wound(pts.map(([x, y]) => P(x, y)));
    const seg = (a: [number, number], b: [number, number]): Seg => ({ a: P(...a), b: P(...b) });
    const id = (s: string) => `drawer-${s}`;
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
            hinge: seg([0, 0], [len, 0]),
            parentId: id('base'),
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
            part: 'drawer',
        },
        {
            id: id(`${side}-inner`),
            name: `Drawer ${title} Inner Wall`,
            polygon: poly([
                [near, -D],
                [near, -D - step + shoulderRadius],
                [near + shoulderRadius * 0.3, -D - step + shoulderRadius * 0.3],
                [near + shoulderRadius, -D - step],
                [far, -D - step - 0.3],
                [far, yb],
                [len - far, yb],
                [len - far, -D - step - 0.3],
                [len - near - shoulderRadius, -D - step],
                [len - near - shoulderRadius * 0.3, -D - step + shoulderRadius * 0.3],
                [len - near, -D - step + shoulderRadius],
                [len - near, -D],
            ]),
            hinge: seg([near, -D], [len - near, -D]),
            parentId: id(side),
            foldAngle: 180,
            foldStage: stages.inner,
            // Over the corner gussets (two boards) on the long walls.
            ...(long ? { stackLayer: -2 } : {}),
            side: 'outside',
            part: 'drawer',
        },
    ];

    // The long inner walls have projecting locking ears at both ends.
    if (long) {
        const ear = Math.min(D * 2, len * 0.36);
        const top = -D - H;
        const bottom = top + H / 2;
        const inset = Math.min(ear * 0.18, 20);
        for (const [end, sign] of [['left', -1], ['right', 1]] as const) {
            const edge = sign < 0 ? far : len - far;
            const outer = edge + sign * ear;
            const slotX = outer - sign * inset;
            panels.push({
                id: id(`${side}-inner-ear-${end}`),
                name: `Drawer ${title} Inner Ear ${end}`,
                polygon: poly([[edge, top], [outer, top], [outer, bottom], [edge, bottom]]),
                hinge: seg([edge, top], [edge, bottom]),
                slits: [side === 'front'
                    ? seg([slotX, bottom], [slotX, bottom - Math.min(10, H * 0.35)])
                    : seg([slotX, top], [slotX, top + Math.min(10, H * 0.35)])],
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
    const inset = long ? far : 3 * t + 2 * longInset;
    const end = measured?.cutDetails ? (long ? 20 : 10) : long ? opts.allowances.creaseEnd : undefined;
    const strip: [number, number][] = long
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
        panels.push({
            id: id(`corner-${side}-${end}`),
            name: `Drawer Corner ${title} ${end}`,
            polygon: poly(gusset(sx)),
            hinge: seg([x(0), 0], [x(0), -H]),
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
function drawerTray(L: number, W: number, D: number, t: number, allowances: DrawerAllowances): Panel[] {
    const lock = drawerLockDepth(D);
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
    const len = L + room;
    // The measured sleeve stays 203.6 long. Its three full panels grow with
    // the board while the fourth side stays 52.1 after the glue overlap.
    const clearance = allowances.measured ? 1.5 + t : room;
    const w = W + clearance;
    const h = D + clearance;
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
            polygon: rect(x0, y0, len, w),
            hinge: line(y0 + w),
            parentId: 'sleeve-side-right',
            foldAngle: 90,
            foldStage: [0.45, 1],
            side: 'outside',
            part,
        },
        {
            id: 'sleeve-side-right',
            name: 'Sleeve Side Right',
            polygon: rect(x0, y0 + w, len, h),
            hinge: line(y0 + w + h),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
            part,
        },
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: rect(x0, y0 + w + h, len, w), foldAngle: 0, side: 'outside', part },
        {
            id: 'sleeve-side-left',
            name: 'Sleeve Side Left',
            // One board short: the glue flap is glued inside it.
            polygon: rect(x0, y0 + 2 * w + h, len, h - t),
            hinge: line(y0 + 2 * w + h),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'outside',
            part,
        },
    ];
    // Rotate the complete sleeve on the sheet so the glue flap is at the bottom,
    // while preserving panel winding and the relative folding relationships.
    const ySum = 2 * y0 - glue + 2 * w + 2 * h - t;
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

export function drawerPanels(params: BoxParams, measuredCuts = false): Panel[] {
    if (params.options?.slidingSurprise) return slidingSurprisePanels(params);
    const { L, W, D, t } = dims(params);
    const allowances = drawerAllowances(params);
    if (measuredCuts && allowances.measured) allowances.measured = { ...allowances.measured, cutDetails: true };
    const tray = drawerTray(L, W, D, t, allowances);
    const trayBox = bounds(tray.map(p => p.polygon));
    const glue = allowances.glue ?? DRAWER_SLEEVE_GLUE;
    const room = drawerSleeveRoom(t);
    // 128030 tray floor Y = 208.05 + 2.5t, including two walls and a lock
    // (116.2 − t) above it. Other drawer layouts keep their original position.
    const leftTrayTop = allowances.measured ? 91.85 + 3.5 * t : undefined;
    const sleeve = leftTrayTop === undefined
        ? drawerSleeve(L, W, D, t, 0, -room / 2, allowances)
        : drawerSleeve(L, W, D, t, trayBox.width + SHEET_GAP, glue, allowances);
    const dx = (leftTrayTop === undefined ? L + room + SHEET_GAP : 0) - trayBox.minX;
    const dy = leftTrayTop === undefined ? 0 : leftTrayTop - trayBox.minY;
    const move = (p: Pt): Pt => pt(p.x + dx, p.y + dy);
    const line = (s: Seg): Seg => ({ a: move(s.a), b: move(s.b) });
    const movedTray = tray.map((panel) => ({
        ...panel,
        polygon: panel.polygon.map(move),
        ...(panel.hinge ? { hinge: line(panel.hinge) } : {}),
        ...(panel.creases ? { creases: panel.creases.map(line) } : {}),
        ...(panel.slits ? { slits: panel.slits.map(line) } : {}),
        ...(panel.perforations ? { perforations: panel.perforations.map(line) } : {}),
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

export function generateDrawer(params: BoxParams): DielineResult {
    const stock = params.measuredEditorStock;
    const key = stock && ['art-custom', 'white-custom', 'kraft-custom'].includes(stock) ? 'white-350g' : stock;
    const profile = key && params.drawer128030 && drawerAllowances(params).measured ? grades[key as keyof typeof grades] : undefined;
    const panels = drawerPanels(params, profile?.t === params.thickness);
    const options = { parts: ['sleeve', 'drawer'], combinedSheet: true };
    // Sliding surprise: the DXF bleed outline is 3 mm even though Pacdora's Flap
    // Details read 5 mm. Keep the geometry bleed at the DXF's 3 mm; the details
    // panel reports the 5 mm reading (drawerMeasurements) without changing it.
    if (!profile || profile.t !== params.thickness) return buildDielineResult(panels, { ...options, bleed: params.options?.slidingSurprise ? 3 : 5 });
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
    return twoPieceEditor(result, profile, 'drawer', 'sleeve');
}
