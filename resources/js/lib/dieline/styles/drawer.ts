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

export function drawerPanels(params: BoxParams, measuredCuts = false): Panel[] {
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
    if (!profile || profile.t !== params.thickness) return buildDielineResult(panels, { ...options, bleed: 5 });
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
