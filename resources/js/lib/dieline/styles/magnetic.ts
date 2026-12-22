import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, round, toMm, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { hinge } from './parts';
import { rigidSizes, WRAP_MM, type RigidSizes } from './rigid';
import { localRigidDxf } from './rigid-local-dxf';
import measuredSheets from '../reference/rigid-361011-editor.json';
import { coreProfile, rigidCoreSheets } from './rigidCoreSheets';

/**
- Magnetic closure box (rigid), six parts built from the DXF (184 x 104 x 42.15 mm).
- layoutParts moves each part's polygons and hinges but NOT its `creases` and `holes`, so every
- builder takes an offset (o) that is added to creases and holes only. generateRigidMagnetic measures
- that offset from the layout, so creases and holes land on their part instead of ghosting elsewhere.
 */

export const PART_NAMES: Record<string, string> = {
    'base-board': 'Base Board',
    'lid-board': 'Lid Board',
    base: 'Base',
    lid: 'Lid',
    liner: 'Liner',
    'lid-liner': 'Lid Liner',
};

export type MagneticSizes = RigidSizes & {
    cover: { length: number; back: number; top: number; flap: number };
    measured361011?: true;
};

// Only the fresh 224 × 164 × 72 mm Manufacture setup has all four cores.
function magneticProfile(params: BoxParams) {
    const r = params.rigid;
    if (params.style !== 'rigid-magnetic' || params.rigidCoreProfile !== 361011
        || params.length + 2 * params.thickness !== 224 || params.width + 2 * params.thickness !== 164
        || params.depth + params.thickness !== 72 || r?.turnIn !== 30 || r.magnet !== true
        || r.reference || r.lidDepth !== undefined || r.lidClearance !== undefined
        || params.options || params.flapSizes) return;
    return coreProfile(params, measuredSheets);
}

export function magneticSizes(params: BoxParams): MagneticSizes {
    const s = rigidSizes(params);
    const b = s.board;
    if (magneticProfile(params)) {
        return {
            ...s,
            measured361011: true,
            cover: {
                length: s.base.length + 6,
                back: s.base.height + 2 * b + 1.5,
                top: s.base.width + 2 * b + 1.5,
                flap: s.base.height + b + .5,
            },
        };
    }
    const flapInput = params.rigid?.lidDepth;
    const flapDefault = s.base.height * 0.6;
    const flapHeight = flapInput === undefined || flapInput === null ? flapDefault : Math.min(toMm(Number(flapInput), params.unit), s.base.height);
    return {
        ...s,
        cover: {
            length: s.base.length + 2 * WRAP_MM + s.clearance,
            back: s.base.height + b,
            top: s.base.width + 2 * b + 2 * WRAP_MM + s.clearance,
            flap: Math.max(10, flapHeight),
        },
    };
}

type XY = [number, number];
type Off = { x: number; y: number };
type Builder = (s: MagneticSizes, o: Off) => Panel[];

const part = (id: string) => id as Panel['part'];

interface MagnetSpec {
    radius: number;
    offsetsX: number[]; // X offsets relative to box center (0 = center)
}

/**
 * Computes magnet hole radius and X offsets relative to center from real
 * physical constraints: edge clearance, minimum center-to-center spacing,
 * and standard 3-magnet layout on medium/large boxes.
 */
function getMagnetSpec(L: number, h: number): MagnetSpec {
    const radius = Math.max(3, Math.min(9, h * 0.22));
    const edgeClearance = Math.max(12, radius + 6);
    const minPitch = radius * 2 + 8;
    const maxHalfSpan = Math.max(0, L / 2 - edgeClearance);

    // At 184mm length, ~0.35 * L (~64.4mm) matches the DXF outer magnet placement
    const preferredHalfSpan = Math.min(maxHalfSpan, L * 0.35);

    if (maxHalfSpan < minPitch * 0.5) {
        return { radius, offsetsX: [0] };
    }

    if (preferredHalfSpan < minPitch) {
        const half = Math.min(maxHalfSpan, Math.max(minPitch * 0.6, maxHalfSpan * 0.75));
        return { radius, offsetsX: [-half, half] };
    }

    return { radius, offsetsX: [-preferredHalfSpan, 0, preferredHalfSpan] };
}

function root(p: Panel['part'], id: string, polygon: Pt[], extra: Pick<Panel, 'creases' | 'holes'> = {}): Panel {
    return { id, name: PART_NAMES[p as string] ?? String(p), polygon, foldAngle: 0, side: 'outside', part: p, ...extra };
}

function piece(
    p: Panel['part'],
    id: string,
    name: string,
    parentId: string,
    polygon: Pt[],
    h: Panel['hinge'],
    foldAngle: number,
    side: Panel['side'],
    extra: Pick<Panel, 'creases' | 'holes'> = {}
): Panel {
    return { id, name, polygon, hinge: h, parentId, foldAngle, side, part: p, ...extra };
}

/** Hinge lines (moved by layoutParts). */
const hline = (y: number, x0: number, x1: number) => hinge(pt(x0, y), pt(x1, y));
const vline = (x: number, y0: number, y1: number) => hinge(pt(x, y0), pt(x, y1));
/** Crease lines (NOT moved by layoutParts, so the offset is added here). */
const cH = (o: Off, y: number, x0: number, x1: number) => hinge(pt(x0 + o.x, y + o.y), pt(x1 + o.x, y + o.y));
const cV = (o: Off, x: number, y0: number, y1: number) => hinge(pt(x + o.x, y0 + o.y), pt(x + o.x, y1 + o.y));
/** Holes, offset the same way. Thin slits are drawn as 0.2 mm wide holes so they are cut lines. */
const holeRect = (o: Off, x: number, y: number, w: number, h: number): Pt[] => rect(x + o.x, y + o.y, w, h);
const slitH = (o: Off, y: number, x0: number, x1: number) => holeRect(o, x0, y - 0.1, x1 - x0, 0.2);
const slitV = (o: Off, x: number, y0: number, y1: number) => holeRect(o, x - 0.1, y0, 0.2, y1 - y0);

/* ------------------------------------------------------------------ Base Board */
const interiorBoardPanels: Builder = (s, o) => {
    const L = s.base.length;
    const W = s.base.width;
    const h = s.base.height;
    const c = s.measured361011 ? h / 2 : h / 4;
    const tick = s.measured361011 ? (s.board === 1.5 ? 3 : 4) : Math.min(3, h / 4);
    const bridge = s.measured361011 ? tick : Math.min(4, h / 4);
    const slitStart = tick + bridge;
    const Wo = L + 2 * h;
    const Ho = W + 2 * h;
    const p = part('base-board');

    const outline: Pt[] = [pt(c, 0), pt(Wo - c, 0), pt(Wo, c), pt(Wo, Ho - c), pt(Wo - c, Ho), pt(c, Ho), pt(0, Ho - c), pt(0, c)];
    const slits: Pt[][] = [
        // Top-left corner (outer ticks + inner slits)
        slitH(o, h, 0, tick), slitH(o, h, slitStart, h),
        slitV(o, h, 0, tick), slitV(o, h, slitStart, h),
        // Top-right corner
        slitH(o, h, Wo - tick, Wo), slitH(o, h, h + L, Wo - slitStart),
        slitV(o, h + L, 0, tick), slitV(o, h + L, slitStart, h),
        // Bottom-left corner
        slitH(o, h + W, 0, tick), slitH(o, h + W, slitStart, h),
        slitV(o, h, Ho - tick, Ho), slitV(o, h, h + W, Ho - slitStart),
        // Bottom-right corner
        slitH(o, h + W, Wo - tick, Wo), slitH(o, h + W, h + L, Wo - slitStart),
        slitV(o, h + L, Ho - tick, Ho), slitV(o, h + L, h + W, Ho - slitStart),
    ];

    const cy = h + W + (s.measured361011 ? 22.5 : h / 2);
    const { radius, offsetsX } = s.measured361011
        ? { radius: 7.5, offsetsX: [27.5 - L / 2, 0, L / 2 - 27.5] }
        : getMagnetSpec(L, h);
    const magnets = offsetsX.map((dx) => circle(h + L / 2 + dx + o.x, cy + o.y, radius));

    return [
        root(p, 'base-board', outline, {
            creases: [cH(o, h, h, h + L), cH(o, h + W, h, h + L), cV(o, h, h, h + W), cV(o, h + L, h, h + W)],
            holes: [...slits, ...magnets],
        }),
    ];
};

/* ------------------------------------------------------------------ Lid Board */
const coverBoardPanels: Builder = (s, o) => {
    const L = s.base.length;
    const Lc = L + 6;
    const H = s.base.height;
    const flapH = s.measured361011 ? s.cover.flap : H + 2.45;
    const top = s.measured361011 ? s.cover.top : s.base.width + 5.5;
    const back = s.measured361011 ? s.cover.back : H + 5.55;
    const y1 = flapH;
    const y2 = y1 + top;
    const y3 = y2 + back;
    const e = s.measured361011 && s.board === 1.5 ? 3 : 4;
    const p = part('lid-board');
    const { offsetsX } = getMagnetSpec(L, H);
    const slitY = Math.min(12.5, Math.max(4, flapH * 0.28));
    // The captured marks are open cuts, supplied separately by rigidCoreSheets.
    const slits = s.measured361011 ? [] : offsetsX.map((dx) => holeRect(o, Lc / 2 + dx - 0.2, slitY, 0.4, 4));

    return [
        root(p, 'lid-board', rect(0, y1, Lc, top)),
        piece(p, 'lb-front', 'Front Flap Board', 'lid-board', rect(0, 0, Lc, flapH), hline(y1, e, Lc - e), 90, 'outside', { holes: slits }),
        piece(p, 'lb-back', 'Back Board', 'lid-board', rect(0, y2, Lc, back), hline(y2, e, Lc - e), 90, 'outside'),
        piece(p, 'lb-bottom', 'Bottom Board', 'lb-back', rect(0, y3, Lc, top), hline(y3, e, Lc - e), 90, 'outside'),
    ];
};

/* ------------------------------------------------------------------ Base (wrap paper) */
const baseWrapPanels: Builder = (s) => {
    // Same dimensions and geometry rules as rigid drawer wrapping paper.
    const L = s.base.length;
    const W = s.base.width;
    const H = s.base.height;

    const Lp = L + 0.7;
    const Wp = W + 0.7;
    const Hp = H + 0.3;

    const b = s.measured361011 ? s.board + .4 : 2.5;
    const r = s.measured361011 ? s.board - .5 : 1.5;
    const tab = s.measured361011 ? H - s.board - .15 : Math.max(3, H - 2);
    const tip = 5;
    const flapW = s.measured361011 ? 20 : Math.max(3, (H - 1) / 2);

    const p = part('base');

    type LocalXY = [number, number];

    interface Link {
        parent: string;
        a: LocalXY;
        b: LocalXY;
        fold?: number;
    }

    const P = (
        id: string,
        name: string,
        poly: LocalXY[],
        link?: Link
    ): Panel => {
        const polygon = poly.map(([x, y]) => pt(x, y));

        if (!link) {
            return {
                id,
                name,
                polygon,
                foldAngle: 0,
                side: 'outside',
                part: p,
            };
        }

        return piece(
            p,
            id,
            name,
            link.parent,
            polygon,
            hinge(
                pt(link.a[0], link.a[1]),
                pt(link.b[0], link.b[1])
            ),
            link.fold ?? 90,
            'outside'
        );
    };

    const rectXY = (
        x: number,
        y: number,
        w: number,
        h: number
    ): LocalXY[] => [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
    ];

    const arc = (
        cx: number,
        cy: number,
        radius: number,
        from: number,
        to: number,
        steps = 6
    ): LocalXY[] => {
        const out: LocalXY[] = [];

        for (let i = 0; i <= steps; i++) {
            const a =
                ((from + ((to - from) * i) / steps) * Math.PI) / 180;

            out.push([
                cx + radius * Math.cos(a),
                cy + radius * Math.sin(a),
            ]);
        }

        return out;
    };

    // Same mirroring logic as drawerPaperPanels().
    const mirror = (
        panels: Panel[],
        axis: 'x' | 'y',
        center: number,
        swap: [string, string]
    ): Panel[] => {
        const [from, to] = swap;

        const rename = (id: string) => id.replace(from, to);

        const m = (point: Pt): Pt =>
            axis === 'x'
                ? pt(2 * center - point.x, point.y)
                : pt(point.x, 2 * center - point.y);

        return panels.map((panel) => ({
            ...panel,
            id: rename(panel.id),
            name: panel.name.replace(
                from.charAt(0).toUpperCase() + from.slice(1),
                to.charAt(0).toUpperCase() + to.slice(1)
            ),
            polygon: panel.polygon.map(m).reverse(),
            ...(panel.parentId
                ? { parentId: rename(panel.parentId) }
                : {}),
            ...(panel.hinge
                ? {
                    hinge: {
                        a: m(panel.hinge.a),
                        b: m(panel.hinge.b),
                    },
                }
                : {}),
        }));
    };

    // --------------------------------------------------------------
    // Base
    // --------------------------------------------------------------
    const base = P(
        'drawer-base',
        'Drawer Base',
        rectXY(0, 0, Lp, Wp)
    );

    // --------------------------------------------------------------
    // Top wall, rounded turn edge, turn-in and tip
    // --------------------------------------------------------------
    const y0 = Wp + Hp;
    const y1 = y0 + b;

    const topWall = P(
        'drawer-top-wall',
        'Drawer Top Wall',
        rectXY(0, Wp, Lp, Hp),
        {
            parent: 'drawer-base',
            a: [0, Wp],
            b: [Lp, Wp],
        }
    );

    const topGap = P(
        'drawer-top-gap',
        'Drawer Top Turn Edge',
        [
            [0, y0],
            [Lp, y0],
            ...arc(Lp - r, y1 - r, r, 0, 90),
            ...arc(r, y1 - r, r, 90, 180),
        ],
        {
            parent: 'drawer-top-wall',
            a: [0, y0],
            b: [Lp, y0],
        }
    );

    const topTab = P(
        'drawer-top-tab',
        'Drawer Top Turn-in',
        [
            [r, y1],
            [Lp - r, y1],
            [Lp - r, y1 + tab],
            [r, y1 + tab],
        ],
        {
            parent: 'drawer-top-gap',
            a: [r, y1],
            b: [Lp - r, y1],
        }
    );

    // The last crease on each wall folds inward, under the floor liner.
    const topTip = P(
        'drawer-top-tip',
        'Drawer Top Turn-in Tip',
        [
            [r, y1 + tab],
            [Lp - r, y1 + tab],
            [Lp - r - tip, y1 + tab + tip],
            [r + tip, y1 + tab + tip],
        ],
        {
            parent: 'drawer-top-tab',
            a: [r, y1 + tab],
            b: [Lp - r, y1 + tab],
            fold: -90,
        }
    );

    const topSet = [
        topWall,
        topGap,
        topTab,
        topTip,
    ];

    // --------------------------------------------------------------
    // Left wall, rounded turn edge, turn-in and tip
    // --------------------------------------------------------------
    const xg = -Hp - b;

    const leftWall = P(
        'drawer-left-wall',
        'Drawer Left Wall',
        [
            [-Hp, 0.5],
            [-0.65, 0.5],
            [-0.15, 0],
            [0, 0],
            [0, Wp],
            [-0.15, Wp],
            [-0.65, Wp - 0.5],
            [-Hp, Wp - 0.5],
        ],
        {
            parent: 'drawer-base',
            a: [0, 0],
            b: [0, Wp],
        }
    );

    const leftGap = P(
        'drawer-left-gap',
        'Drawer Left Turn Edge',
        [
            [-Hp, 0.5],
            [-Hp, Wp - 0.5],
            ...arc(-Hp - 1, Wp - 2, r, 90, 180),
            ...arc(-Hp - 1, 2, r, 180, 270),
        ],
        {
            parent: 'drawer-left-wall',
            a: [-Hp, 0.5],
            b: [-Hp, Wp - 0.5],
        }
    );

    const leftTab = P(
        'drawer-left-tab',
        'Drawer Left Turn-in',
        [
            [xg, 2],
            [xg, Wp - 2],
            [xg - tab, Wp - 2],
            [xg - tab, 2],
        ],
        {
            parent: 'drawer-left-gap',
            a: [xg, 2],
            b: [xg, Wp - 2],
        }
    );

    const leftTip = P(
        'drawer-left-tip',
        'Drawer Left Turn-in Tip',
        [
            [xg - tab, 2],
            [xg - tab, Wp - 2],
            [xg - tab - tip, Wp - 2 - tip],
            [xg - tab - tip, 2 + tip],
        ],
        {
            parent: 'drawer-left-tab',
            a: [xg - tab, 2],
            b: [xg - tab, Wp - 2],
            fold: -90,
        }
    );

    const leftSet = [
        leftWall,
        leftGap,
        leftTab,
        leftTip,
    ];

    // --------------------------------------------------------------
    // Top-left corner flap and wedge
    // --------------------------------------------------------------
    const flapMain = P(
        'drawer-flap-top-left',
        'Drawer Corner Flap Top Left',
        [
            [-0.15, Wp],
            [-0.15 - b, Wp + b],
            [-flapW, Wp + b],
            [-flapW, y0],
            [0, y0],
            [0, Wp],
        ],
        {
            parent: 'drawer-top-wall',
            a: [0, Wp],
            b: [0, y0],
        }
    );

    const flapWedge = P(
        'drawer-flap-top-left-wedge',
        'Drawer Corner Flap Top Left Wedge',
        [
            [-flapW, y0],
            [0, y0],
            [0, y0 + 0.5],
            [-2, y0 + 2],
        ],
        {
            parent: 'drawer-flap-top-left',
            a: [-flapW, y0],
            b: [0, y0],
        }
    );

    const flapTL = [
        flapMain,
        flapWedge,
    ];

    const flapTR = mirror(
        flapTL,
        'x',
        Lp / 2,
        ['left', 'right']
    );

    const flapBL = mirror(
        flapTL,
        'y',
        Wp / 2,
        ['top', 'bottom']
    );

    const flapBR = mirror(
        flapTR,
        'y',
        Wp / 2,
        ['top', 'bottom']
    );

    // --------------------------------------------------------------
    // Return the exact drawer wrapping-paper geometry
    // --------------------------------------------------------------
    return [
        base,

        ...topSet,
        ...mirror(topSet, 'y', Wp / 2, ['top', 'bottom']),

        ...leftSet,
        ...mirror(leftSet, 'x', Lp / 2, ['left', 'right']),

        ...flapTL,
        ...flapTR,
        ...flapBL,
        ...flapBR,
    ];
};


/* ------------------------------------------------------------------ Lid (wrap paper), matches the capture */
const coverPanels: Builder = (s, o) => {
    const L = s.base.length;
    const W = s.base.width;
    const H = s.base.height;
    const xl = 29.6;
    const T = s.measured361011 ? s.board + .4 : 2.4;
    const xl2 = xl + T;
    const xr2 = xl2 + L + 6.6;
    const xr = xr2 + T;
    const total = xr + xl;
    const sec = s.measured361011
        ? [s.cover.flap + .3, s.cover.top, s.cover.back, s.cover.top + .3]
        : [H + 2.75, W + 5.5, H + 5.55, W + 5.8];
    const y0 = s.measured361011 ? 29.6 : 29.5;
    const y1 = y0 + T;
    const ya = y1 + sec[0];
    const yb = ya + sec[1];
    const yc = yb + sec[2];
    const yd = yc + sec[3];
    const ye = yd + T;
    const yend = ye + (s.measured361011 ? 29.6 : 29.7);
    const p = part('lid');
    // Turn-ins are 'outside' so the editor does not shade them as a turn-in zone.
    const side: Panel['side'] = 'outside';

    return [
        root(p, 'lid-top', rect(xl, ya, xr - xl, sec[1])),
        piece(p, 'lid-flap', 'Front Flap', 'lid-top', [pt(xl, y1), pt(xl2, y0), pt(xr2, y0), pt(xr, y1), pt(xr, ya), pt(xl, ya)], hline(ya, xl, xr), 90, 'outside'),
        piece(p, 'lid-back', 'Back', 'lid-top', rect(xl, yb, xr - xl, sec[2]), hline(yb, xl, xr), 90, 'outside'),
        piece(p, 'lid-bottom', 'Bottom', 'lid-back', [pt(xl, yc), pt(xr, yc), pt(xr, yd), pt(xr2, ye), pt(xl2, ye), pt(xl, yd)], hline(yc, xl, xr), 90, 'outside'),
        piece(p, 'lid-turnin-top', 'Lid End Top', 'lid-flap', [pt(xl2, y0), pt(xl2 + xl, 0), pt(xr2 - xl, 0), pt(xr2, y0)], hline(y0, xl2, xr2), 180, side, {
            creases: [cH(o, y1, xl, xr)],
        }),
        piece(p, 'lid-turnin-bottom', 'Lid End Bottom', 'lid-bottom', [pt(xl2, ye), pt(xr2, ye), pt(xr2 - xl, yend), pt(xl2 + xl, yend)], hline(ye, xl2, xr2), 180, side, {
            creases: [cH(o, yd, xl, xr)],
        }),
        piece(p, 'lid-turnin-left', 'Lid Side Left', 'lid-top', [pt(xl, y1), pt(0, y1 + 5.2), pt(0, yd - 5.3), pt(xl, yd)], vline(xl, y1, yd), 180, side, {
            creases: [cV(o, xl2, y1, yd), cH(o, ya, 0, xl), cH(o, yb, 0, xl), cH(o, yc, 0, xl)],
        }),
        piece(p, 'lid-turnin-right', 'Lid Side Right', 'lid-top', [pt(xr, y1), pt(total, y1 + 5.2), pt(total, yd - 5.3), pt(xr, yd)], vline(xr, y1, yd), 180, side, {
            creases: [cV(o, xr2, y1, yd), cH(o, ya, xr, total), cH(o, yb, xr, total), cH(o, yc, xr, total)],
        }),
    ];
};

/* ------------------------------------------------------------------ Liner / Lid Liner */
const baseInsidePanels: Builder = (s) => [
    { ...root(part('liner'), 'bi-floor', s.measured361011
        ? rect(0, 0, s.liner.length, s.liner.width)
        : rect(0, 0, s.base.length - 5, s.base.width - 5)), side: 'inside' },
];

const coverInsidePanels: Builder = (s) => {
    const Li = s.base.length - 9.4;
    const flapH = s.measured361011 ? s.cover.flap - 7.7 : 36.9;
    const top = s.measured361011 ? s.cover.top : s.base.width + 5.5;
    const back = 30;
    const p = part('lid-liner');
    return [
        { ...root(p, 'li-top', rect(0, flapH, Li, top)), side: 'inside' },
        piece(p, 'li-front', 'Front Flap', 'li-top', rect(0, 0, Li, flapH), hline(flapH, 0, Li), 90, 'inside'),
        piece(p, 'li-back', 'Back', 'li-top', rect(0, flapH + top, Li, back), hline(flapH + top, 0, Li), 90, 'inside'),
    ];
};

function chipboardList(s: MagneticSizes): ChipboardPiece[] {
    const r = (v: number) => round(v, 1);
    const make = (p: ChipboardPiece['part'], name: string, width: number, height: number, quantity: number): ChipboardPiece => ({
        part: p, name, width: r(width), height: r(height), quantity,
    });
    const H = s.base.height;
    const Lc = s.base.length + 6;
    if (s.measured361011) return [
        make('base-board', 'Tray board (one piece, V-grooved)', s.base.length + 2 * H, s.base.width + 2 * H, 1),
        make('lid-board', 'Cover board (one piece, V-grooved)', s.cover.length, s.cover.flap + 2 * s.cover.top + s.cover.back, 1),
    ];
    return [
        make('base', 'Base bottom', s.base.length, s.base.width, 1),
        make('base', 'Base long wall', s.base.length, H, 2),
        make('base', 'Base short wall', s.base.width, H, 2),
        make('lid', 'Cover front flap board', Lc, H + 2.45, 1),
        make('lid', 'Cover top board', Lc, s.base.width + 5.5, 1),
        make('lid', 'Cover back board', Lc, H + 5.55, 1),
        make('lid', 'Cover bottom board', Lc, s.base.width + 5.5, 1),
    ];
}

const BUILDERS: Builder[] = [interiorBoardPanels, coverBoardPanels, baseWrapPanels, coverPanels, baseInsidePanels, coverInsidePanels];

const MAGNETIC_SHEET_PARTS = ['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner'];
const MAGNETIC_SHEET_NAMES: Record<string, string> = {
    'base-board': 'Base · greyboard',
    base: 'Base · wrapping paper',
    liner: 'Base · liner',
    'lid-board': 'Cover · greyboard',
    lid: 'Cover · wrapping paper',
    'lid-liner': 'Cover · liner',
};

/** Arrange magnetic box dielines as the reference sheet: base row, lid row; board, outside, inside. */
function layoutMagneticSheet(groups: Panel[][]): { panels: Panel[]; labels: { text: string; x: number; y: number; width: number }[] } {
    const gapX = 86;
    const gapY = 56;
    const cells = groups.map((group) => bounds(group.map((panel) => panel.polygon)));
    const columnWidths = [0, 0, 0];
    const rowHeights = [0, 0];
    cells.forEach((box, i) => {
        columnWidths[i % 3] = Math.max(columnWidths[i % 3], box.width);
        rowHeights[Math.floor(i / 3)] = Math.max(rowHeights[Math.floor(i / 3)], box.height);
    });
    const columnX = [0, columnWidths[0] + gapX, columnWidths[0] + gapX + columnWidths[1] + gapX];
    const rowY = [0, rowHeights[0] + gapY];
    const panels: Panel[] = [];
    const labels: { text: string; x: number; y: number; width: number }[] = [];
    groups.forEach((group, i) => {
        const box = cells[i];
        const x = columnX[i % 3] - box.minX;
        const y = rowY[Math.floor(i / 3)] - box.minY;
        panels.push(...group.map((panel) => ({
            ...panel,
            polygon: translate(panel.polygon, x, y),
            hinge: panel.hinge ? { a: pt(panel.hinge.a.x + x, panel.hinge.a.y + y), b: pt(panel.hinge.b.x + x, panel.hinge.b.y + y) } : undefined,
        })));
        labels.push({ text: MAGNETIC_SHEET_NAMES[MAGNETIC_SHEET_PARTS[i]], x: columnX[i % 3], y: rowY[Math.floor(i / 3)] - 8, width: box.width });
    });
    return { panels, labels };
}

const xyOf = (p: unknown): XY => (Array.isArray(p) ? [p[0], p[1]] : [(p as { x: number }).x, (p as { y: number }).y]);

export function generateRigidMagnetic(params: BoxParams): DielineResult {
    const s = magneticSizes(params);
    const zero: Off = { x: 0, y: 0 };

    // Pass 1: lay out with no offset and measure how far layoutParts moved each part.
    const probe = MAGNETIC_SHEET_PARTS.map((partName) => BUILDERS.find((builder) => builder(s, zero).some((panel) => panel.part === partName))!(s, zero));
    const laid = layoutMagneticSheet(probe).panels;
    const offsets: Off[] = probe.map((panels) => {
        const r = panels[0];
        const moved = laid.find((q) => q.id === r.id);
        if (!moved) return zero;
        const [x0, y0] = xyOf(r.polygon[0]);
        const [x1, y1] = xyOf(moved.polygon[0]);
        // If layoutParts already moved creases/holes (e.g. fixed later), no extra offset is needed.
        const withLines = panels.find((q) => (q.creases && q.creases.length) || (q.holes && q.holes.length));
        const movedLines = withLines && laid.find((q) => q.id === withLines.id);
        const untouched = !withLines || !movedLines || JSON.stringify([withLines.creases, withLines.holes]) === JSON.stringify([movedLines.creases, movedLines.holes]);
        return untouched ? { x: x1 - x0, y: y1 - y0 } : zero;
    });

    // Pass 2: rebuild with the measured offsets applied to creases and holes only.
    const groups = MAGNETIC_SHEET_PARTS.map((partName, i) => {
        const builder = BUILDERS.find((candidate) => candidate(s, zero).some((panel) => panel.part === partName))!;
        return builder(s, offsets[i]);
    });
    const { panels, labels } = layoutMagneticSheet(groups);
    const result = {
        ...buildDielineResult(panels, { parts: MAGNETIC_SHEET_PARTS, combinedSheet: true, sheetLabels: labels }),
        ...localRigidDxf(params),
        chipboard: chipboardList(s),
    };
    return rigidCoreSheets(result, magneticProfile(params)) ?? result;
}
