import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, signedArea } from '../geometry';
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
/** Corner gussets reach two thirds of the wall height along each wall. */
const GUSSET_REACH = 2 / 3;
/** The gusset's diagonal is cut from the floor corner this far out (of its length), creased beyond. */
const GUSSET_CUT = 0.51;
/** Slope of the gusset's rim edge (it falls away from the wall's top corner). */
const GUSSET_RIM_SLOPE = Math.tan((10 * Math.PI) / 180);
/** Part of the lock strip's hinge creased solid at each end; the middle is perforated. */
const LOCK_SOLID = 0.1;
/** Sleeve glue flap (mm) and the taper on its ends. */
export const DRAWER_SLEEVE_GLUE = 13;
const SLEEVE_GLUE_TAPER = DRAWER_SLEEVE_GLUE * Math.tan((15 * Math.PI) / 180);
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
    ends: [string, string];
    place: (p: Pt) => Pt;
    stages: { inner: [number, number]; lock: [number, number] };
}): Panel[] {
    const { side, len, long, D, t, lock, ends, place, stages } = opts;
    const H = D - t;
    // Inner walls are a little narrower than their wall so they clear the gussets and each other:
    // long ones more so at the floor end, short ones at the fold end.
    const near = long ? 0.6 * t : 2.6 * t;
    const far = long ? 3.2 * t : 0.6 * t;
    const step = H / 2;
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
                [near, -D - step],
                [far, -D - step - 0.3],
                [far, yb],
                [len - far, yb],
                [len - far, -D - step - 0.3],
                [len - near, -D - step],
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

    // Lock strip: lies on the floor. Its fold is creased at the ends and perforated between.
    // Long strips start where their inner wall ends; short ones further in, so the strips' slanted
    // ends meet on the floor corner without overlapping.
    const inset = long ? far : 4.2 * t;
    const strip: [number, number][] = long
        ? [
              [inset, yb],
              [inset, yb - 1.3 * k],
              [inset + lock, yb - 6.8 * k],
              [inset + lock, yb - lock],
              [len - inset - lock, yb - lock],
              [len - inset - lock, yb - 6.8 * k],
              [len - inset, yb - 1.3 * k],
              [len - inset, yb],
          ]
        : [
              [inset, yb],
              [inset + 5.5 * k, yb - lock],
              [len - inset - 5.5 * k, yb - lock],
              [len - inset, yb],
          ];
    const solid = Math.min(LOCK_SOLID * len, (len - 2 * inset) / 3);
    panels.push({
        id: id(`${side}-lock`),
        name: `Drawer ${title} Lock Strip`,
        polygon: poly(strip),
        hinge: seg([inset, yb], [len - inset, yb]),
        perforations: [seg([inset + solid, yb], [len - inset - solid, yb])],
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
    const e = GUSSET_REACH * H;
    const c = Math.min(1.7, e * 0.06);
    const gusset = (sx: number): [number, number][] => {
        const x = (v: number) => (sx < 0 ? -v : len + v);
        return [
            [x(0), 0],
            [x(0), -H],
            [x(e - c), -H + (e - c) * GUSSET_RIM_SLOPE],
            [x(e), -H + e * GUSSET_RIM_SLOPE + c],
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
            // The diagonal is cut from the floor corner, then creased where the two halves meet.
            ...(long ? { creases: [seg([x(GUSSET_CUT * e), -GUSSET_CUT * e], [x(e), -e])] } : { stackLayer: -1 }),
            side: 'outside',
            part: 'drawer',
        });
    }
    return panels;
}

/** The drawer: floor (root) and its four double walls, floor corner at the origin. */
function drawerTray(L: number, W: number, D: number, t: number): Panel[] {
    const lock = drawerLockDepth(D);
    const common = { D, t, lock };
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
function drawerSleeve(L: number, W: number, D: number, t: number, x0: number, y0: number): Panel[] {
    const room = drawerSleeveRoom(t);
    const len = L + room;
    const w = W + room;
    const h = D + room;
    const line = (y: number) => hinge(pt(x0, y), pt(x0 + len, y));
    const part = 'sleeve' as const;
    const panels: Panel[] = [
        {
            id: 'sleeve-glue',
            name: 'Sleeve Glue Flap',
            polygon: wound(flap(pt(x0, y0), pt(x0 + len, y0), UP, DRAWER_SLEEVE_GLUE, SLEEVE_GLUE_TAPER)),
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
    const ySum = 2 * y0 - DRAWER_SLEEVE_GLUE + 2 * w + 2 * h - t;
    const rotate = (point: Pt): Pt => pt(2 * x0 + len - point.x, ySum - point.y);
    return panels.map((panel) => ({
        ...panel,
        polygon: panel.polygon.map(rotate),
        ...(panel.hinge ? { hinge: { a: rotate(panel.hinge.a), b: rotate(panel.hinge.b) } } : {}),
    }));
}

export function drawerPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const tray = drawerTray(L, W, D, t);
    const right = Math.max(...tray.flatMap((p) => p.polygon.map((q) => q.x)));
    // The sleeve's top lines up with the drawer floor, its fold just above the floor's edge.
    const sleeve = drawerSleeve(L, W, D, t, right + SHEET_GAP, -drawerSleeveRoom(t) / 2);
    return withWindow([...tray, ...sleeve], 'sleeve-top', params.options?.window);
}

export function generateDrawer(params: BoxParams): DielineResult {
    return buildDielineResult(drawerPanels(params), { parts: ['sleeve', 'drawer'], combinedSheet: true, bleed: 5 });
}
