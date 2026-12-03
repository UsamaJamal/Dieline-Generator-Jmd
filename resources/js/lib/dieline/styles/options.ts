import type { BottomStyle, FoldCurvePoint, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, signedArea } from '../geometry';
import {
    chamferFlap,
    clamp,
    DOWN,
    flap,
    hinge,
    pacdoraDustFlap,
    pacdoraLidPolygon,
    pacdoraTuckFlap,
    TUCK_DROP,
    TUCK_INSET,
    TUCK_NICK,
    tuckShoulderSlits,
} from './parts';

/* ------------------------------------------------------------------ hole shapes */

/** Polygon approximating a circle (paths only use straight lines). */
export function circle(cx: number, cy: number, r: number, segments = 32): Pt[] {
    return Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2;
        return pt(cx + r * Math.cos(a), cy + r * Math.sin(a));
    });
}

/** Rectangle with rounded corners (each corner a few straight segments). */
export function roundedRect(x: number, y: number, w: number, h: number, r: number, steps = 4): Pt[] {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    if (rr === 0) return rect(x, y, w, h);
    const corners: [number, number, number][] = [
        [x + w - rr, y + rr, -90],
        [x + w - rr, y + h - rr, 0],
        [x + rr, y + h - rr, 90],
        [x + rr, y + rr, 180],
    ];
    const out: Pt[] = [];
    for (const [cx, cy, start] of corners) {
        for (let i = 0; i <= steps; i++) {
            const a = ((start + (90 * i) / steps) * Math.PI) / 180;
            out.push(pt(cx + rr * Math.cos(a), cy + rr * Math.sin(a)));
        }
    }
    return out;
}

/** Stadium shape (handle holes, euro slots), centred on (cx, cy). */
export function slot(cx: number, cy: number, w: number, h: number): Pt[] {
    return roundedRect(cx - w / 2, cy - h / 2, w, h, h / 2, 6);
}

/* ----------------------------------------------------------------------- window */

/**
 * A window inset from the panel's bounding box (20 % margins, at least 8 mm). Returns null when
 * the panel is too small to keep a usable frame around the window.
 */
export function windowHole(polygon: Pt[]): Pt[] | null {
    const b = bounds([polygon]);
    const mx = Math.max(8, b.width * 0.2);
    const my = Math.max(8, b.height * 0.2);
    const w = b.width - 2 * mx;
    const h = b.height - 2 * my;
    if (w < 15 || h < 15) return null;
    return roundedRect(b.minX + mx, b.minY + my, w, h, Math.min(6, w / 6, h / 6));
}

/** Adds a window to one panel when `enabled`. */
export function withWindow(panels: Panel[], panelId: string | undefined, enabled: boolean | undefined): Panel[] {
    if (!enabled || !panelId) return panels;
    return panels.map((p) => {
        if (p.id !== panelId) return p;
        const hole = windowHole(p.polygon);
        return hole ? { ...p, holes: [...(p.holes ?? []), hole] } : p;
    });
}

/* -------------------------------------------------------------- bottom closures */

/**
 * The four walls of a carton laid out in a row (back, side 1, front, side 2), each with its left
 * x. Long walls are L wide, side walls W wide, and their bottom edge is at y = D.
 */
export type WallRow = { back: number; side1: number; front: number; side2: number };

/**
 * Bottom closure panels hanging off the walls' bottom edge. 'tuck' puts the lid on `lidOn`;
 * the snap lock and auto lock styles use a flap on every wall. Parent ids: 'back', 'side-1',
 * 'front', 'side-2'.
 */
export function bottomPanels(kind: BottomStyle, x: WallRow, L: number, W: number, D: number, t: number, lidOn: 'back' | 'front'): Panel[] {
    if (kind === 'snap-lock') return snapLockBottom(x, L, W, D, t);
    if (kind === 'auto-lock') return autoLockBottom(x, L, W, D);
    return tuckBottom(x, L, W, D, lidOn);
}

/** Tuck bottom: lid + tuck flap on one long wall, dust flaps on the side walls. */
function tuckBottom(x: WallRow, L: number, W: number, D: number, lidOn: 'back' | 'front'): Panel[] {
    const tuck = Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const dust = Math.min(L * 0.45, W * 0.9);
    const dustTaper = Math.min(dust * 0.3, W * 0.2);
    const xl = lidOn === 'front' ? x.front : x.back;
    const shoulder = Math.min(6, L * 0.07);
    return [
        {
            id: 'bottom-lid',
            name: 'Bottom Lid',
            polygon: pacdoraLidPolygon(pt(xl, D), pt(xl + L, D), DOWN, W, shoulder, TUCK_DROP),
            hinge: hinge(pt(xl, D), pt(xl + L, D)),
            parentId: lidOn,
            foldAngle: 90,
            side: 'outside',
            slits: tuckShoulderSlits(pt(xl, D + W), pt(xl + L, D + W), DOWN, shoulder, TUCK_DROP, TUCK_NICK),
        },
        {
            id: 'bottom-tuck',
            name: 'Bottom Tuck',
            polygon: pacdoraTuckFlap(pt(xl, D + W), pt(xl + L, D + W), DOWN, tuck, Math.min(11, tuck * 0.7), TUCK_INSET, shoulder, TUCK_DROP),
            hinge: hinge(pt(xl + shoulder, D + W - TUCK_DROP), pt(xl + L - shoulder, D + W - TUCK_DROP)),
            parentId: 'bottom-lid',
            foldAngle: 90,
            side: 'inside',
        },
        ...(['1', '2'] as const).map((n): Panel => {
            const xs = n === '1' ? x.side1 : x.side2;
            const lidAtA = (lidOn === 'back' && n === '1') || (lidOn === 'front' && n === '2');
            return {
                id: `bottom-dust-${n}`,
                name: `Bottom Dust Flap ${n}`,
                polygon: pacdoraDustFlap(pt(xs, D), pt(xs + W, D), DOWN, dust, lidAtA),
                hinge: hinge(pt(xs, D), pt(xs + W, D)),
                parentId: `side-${n}`,
                foldAngle: 92,
                side: 'inside',
            };
        }),
    ];
}

/**
 * 1-2-3 snap lock bottom: the side flaps fold in first, the back flap's tongue reaches past
 * the middle and locks into a slot in the front flap.
 */
/**
 * A polyline with its corner `at` (an index into `points`) rounded off by a circular fillet of
 * radius `r` (shrunk to fit the two edges), as `segments` straight pieces.
 */
export function fillet(points: Pt[], at: number, r: number, segments = 4): Pt[] {
    const p = points[at];
    const a = points[at - 1];
    const b = points[at + 1];
    const ua = { x: a.x - p.x, y: a.y - p.y };
    const ub = { x: b.x - p.x, y: b.y - p.y };
    const la = Math.hypot(ua.x, ua.y);
    const lb = Math.hypot(ub.x, ub.y);
    const cos = (ua.x * ub.x + ua.y * ub.y) / (la * lb);
    const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
    if (r <= 0 || angle < 1e-3 || angle > Math.PI - 1e-3) return points;
    // Distance from the corner to where the arc meets each edge.
    const d = Math.min(r / Math.tan(angle / 2), la * 0.45, lb * 0.45);
    const rr = d * Math.tan(angle / 2);
    const s = pt(p.x + (ua.x / la) * d, p.y + (ua.y / la) * d);
    const e = pt(p.x + (ub.x / lb) * d, p.y + (ub.y / lb) * d);
    const bis = { x: ua.x / la + ub.x / lb, y: ua.y / la + ub.y / lb };
    const bl = Math.hypot(bis.x, bis.y);
    const c = pt(p.x + (bis.x / bl) * (rr / Math.sin(angle / 2)), p.y + (bis.y / bl) * (rr / Math.sin(angle / 2)));
    const a0 = Math.atan2(s.y - c.y, s.x - c.x);
    let sweep = Math.atan2(e.y - c.y, e.x - c.x) - a0;
    if (sweep > Math.PI) sweep -= 2 * Math.PI;
    if (sweep < -Math.PI) sweep += 2 * Math.PI;
    const arc = Array.from({ length: segments + 1 }, (_, i) => pt(c.x + rr * Math.cos(a0 + (sweep * i) / segments), c.y + rr * Math.sin(a0 + (sweep * i) / segments)));
    return [...points.slice(0, at), ...arc, ...points.slice(at + 1)];
}

/**
 * Snap lock ("1-2-3") bottom, laid out the way the industry (Pacdora 102010) draws it:
 *
 *   back  (opposite the lid's tuck): a full-width flap W/2 + tab deep with a notch W wide and
 *         `tab` deep cut out of its middle;
 *   front (`lidOn`'s opposite… the receiving wall): a trapezoid whose sides run at 45° from the
 *         corners to half the width, carrying a centred tab that reaches into the back flap's notch;
 *   sides: each a straight edge on the front-wall side and a 45° edge on the back-wall side, down
 *         to half the width, then a small tab.
 *
 * Closing order (Pacdora's 3D model, frame by frame):
 *   1. the notched back flap closes first;
 *   2. the two side flaps close over it (their 45° edges leave its corners showing);
 *   3. the front flap swings shut over them all, one rigid piece, its tab riding in on the back flap;
 *   4. the lock: as the front flap shuts its tab tucks in. It swings into the box past the back
 *      flap's notch edge and lies down flat inside the back flap (`bottom-front-tab`, joined to
 *      the flap by a sharp bend: no crease, no cut, no safe line).
 * Closed, every flap lies flat in the bottom's plane (no tilt left over, so the bottom reads as
 * one flat face, as on Pacdora); only the board thickness stacks them. Opening runs the other way.
 * The flaps carry that motion and stacking themselves (`SNAP_LOCK_MOTION`), so every style with
 * this bottom closes it the same way. Every cut stops a hair short of the creases (`gap`) so the
 * flaps clear the walls next to them.
 */
export const SNAP_LOCK_MOTION = {
    'bottom-back': { foldStage: [0.3, 0.42], stackLayer: 2 },
    'bottom-side-1': { foldStage: [0.4, 0.52], stackLayer: 1 },
    'bottom-side-2': { foldStage: [0.4, 0.52], stackLayer: 1 },
    'bottom-front': { foldStage: [0.5, 0.62], stackLayer: 0 },
    // The lock. Flat on its flap until the flap is shut (0.62). Then the tab tucks in: it swings
    // up into the box past the back flap's notch edge while it is lifted into its layer inside the
    // back flap (0.62 → 0.645), and lies back down there, flat (0.645 → 0.68). It swings about its
    // own join only once the flap is down: any earlier its tip would sweep through the back flap
    // and the side flaps' tips. (Dropping straight through the back flap, the old lock, moved one
    // board's thickness and just looked like the flap lying over it.)
    'bottom-front-tab': {
        foldStage: [0.62, 0.68],
        stackLayer: 3,
        stackFade: [0, 0.35],
        foldCurve: [{ at: 0.4, angle: 50 }],
    },
} as const satisfies Record<string, FlapMotion>;

type FlapMotion = Pick<Panel, 'stackLayer'> & {
    foldStage: readonly [number, number];
    stackFade?: readonly [number, number];
    foldCurve?: readonly FoldCurvePoint[];
};

function snapLockBottom(x: WallRow, L: number, W: number, D: number, t: number): Panel[] {
    const half = W / 2;
    const tab = clamp(W * 0.265, 4, 25);
    const deep = half + tab;
    const gap = clamp(t * 1.25, 0.3, 1);
    const r = clamp(tab * 0.25, 0.8, 4);
    // The front flap's tab spans what the 45° sides leave of the length (L − W), within reason.
    const tabW = clamp(L - 2 * half, L * 0.3, L - 2 * gap);
    const run = (L - tabW) / 2; // how far each sloping side runs along the length
    const notchW = Math.min(tabW + 2 * gap, L - 4 * gap);

    const xb = x.back;
    const xbc = xb + L / 2;
    const back: Pt[] = fillet(
        fillet(
            [
                pt(xb + L - gap, D),
                pt(xb + L - gap, D + deep),
                pt(xbc + notchW / 2, D + deep),
                pt(xbc + notchW / 2, D + half),
                pt(xbc - notchW / 2, D + half),
                pt(xbc - notchW / 2, D + deep),
                pt(xb + gap, D + deep),
                pt(xb + gap, D),
            ],
            5,
            r,
        ),
        2,
        r,
    );

    const xf = x.front;
    const xfc = xf + L / 2;
    // The front flap: a trapezoid with 45° sides out to half the width, and its tab beyond that,
    // one piece of board. The tab is a panel of its own (a sharp bend, drawn as nothing) only so
    // that it can lock under the back flap while the flap stays outside the side flaps.
    const front: Pt[] = [pt(xf + L - gap, D), pt(xfc + tabW / 2, D + half), pt(xfc - tabW / 2, D + half), pt(xf + gap, D)];
    const frontTab: Pt[] = fillet(
        fillet([pt(xfc + tabW / 2, D + half), pt(xfc + tabW / 2, D + deep), pt(xfc - tabW / 2, D + deep), pt(xfc - tabW / 2, D + half)], 2, r),
        1,
        r,
    );

    /** A side flap: straight edge on the front-wall side, 45° edge from the back-wall corner. */
    const sideFlap = (x0: number, frontOnLeft: boolean): Pt[] => {
        // Laid out with the front wall on the left (u across from it, v down from the crease):
        // straight down the front side, across the foot, the tab leaning back out a little
        // (`kick`), then 45° from half way across back up to the back-wall corner.
        const kick = tab * 0.27;
        const local = fillet([pt(gap, 0), pt(gap, deep), pt(half + kick, deep), pt(half, half), pt(W - gap, 0)], 2, r);
        const placed = local.map((q) => pt(frontOnLeft ? x0 + q.x : x0 + W - q.x, D + q.y));
        // Mirroring flips the winding; keep every flap wound like the walls.
        return signedArea(placed) < 0 ? placed.reverse() : placed;
    };

    const panels: Panel[] = [
        {
            id: 'bottom-side-1',
            name: 'Bottom Flap Side 1',
            // Side 1 sits between the back (left) and the front (right).
            polygon: sideFlap(x.side1, false),
            hinge: hinge(pt(x.side1, D), pt(x.side1 + W, D)),
            parentId: 'side-1',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'bottom-side-2',
            name: 'Bottom Flap Side 2',
            // Side 2 sits between the front (left) and the glue / back (right).
            polygon: sideFlap(x.side2, true),
            hinge: hinge(pt(x.side2, D), pt(x.side2 + W, D)),
            parentId: 'side-2',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'bottom-back',
            name: 'Bottom Flap Back (notch)',
            polygon: back,
            hinge: hinge(pt(xb, D), pt(xb + L, D)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-front',
            name: 'Bottom Flap Front (tab)',
            polygon: front,
            hinge: hinge(pt(xf, D), pt(xf + L, D)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-front-tab',
            name: 'Bottom Flap Front Tab',
            polygon: frontTab,
            hinge: hinge(pt(xfc - tabW / 2, D + half), pt(xfc + tabW / 2, D + half)),
            hingeKind: 'bend',
            parentId: 'bottom-front',
            faceOf: 'bottom-front',
            foldAngle: 0,
            side: 'outside',
        },
    ];
    return panels.map((p) => {
        const m: FlapMotion = SNAP_LOCK_MOTION[p.id as keyof typeof SNAP_LOCK_MOTION];
        return {
            ...p,
            stackLayer: m.stackLayer,
            foldStage: [m.foldStage[0], m.foldStage[1]],
            ...(m.stackFade ? { stackFade: [m.stackFade[0], m.stackFade[1]] as [number, number] } : {}),
            ...(m.foldCurve ? { foldCurve: m.foldCurve.map((f) => ({ ...f })) } : {}),
        };
    });
}

/**
 * Auto (crash) lock bottom: pre-glued at the factory, it pops into place when the carton is
 * opened. The long flaps hook into each other past the middle; the side flaps carry the
 * 45° glue zones (extra creases) that the long flaps are glued to.
 */
function autoLockBottom(x: WallRow, L: number, W: number, D: number): Panel[] {
    const major = W / 2 + clamp(W * 0.15, 5, 20);
    const step = clamp(W * 0.12, 4, 15);
    const taper = Math.min(major * 0.25, L * 0.15);
    const minor = Math.min(L * 0.42, W * 1.2);
    const minorTaper = minor * 0.12;
    const glue = Math.min(minor * 0.85, W * 0.45);

    const majorFlap = (id: 'back' | 'front', x0: number): Panel => {
        const xc = x0 + L / 2;
        return {
            id: `bottom-${id}`,
            name: `Bottom Flap ${id === 'back' ? 'Back' : 'Front'} (lock)`,
            polygon: [
                pt(x0, D),
                pt(x0 + taper, D + major),
                pt(xc, D + major),
                pt(xc, D + major - step),
                pt(x0 + L - taper, D + major - step),
                pt(x0 + L, D),
            ],
            hinge: hinge(pt(x0, D), pt(x0 + L, D)),
            parentId: id,
            foldAngle: 90,
            side: 'outside',
        };
    };

    const minorFlap = (n: '1' | '2', x0: number): Panel => {
        // Glue zone on the end next to the front wall: side 1 → right end, side 2 → left end.
        const corner = n === '1' ? pt(x0 + W, D) : pt(x0, D);
        const dir = n === '1' ? -1 : 1;
        return {
            id: `bottom-side-${n}`,
            name: `Bottom Flap Side ${n} (glue)`,
            polygon: flap(pt(x0, D), pt(x0 + W, D), DOWN, minor, minorTaper),
            hinge: hinge(pt(x0, D), pt(x0 + W, D)),
            parentId: `side-${n}`,
            foldAngle: 90,
            side: 'inside',
            creases: [{ a: corner, b: pt(corner.x + dir * glue, D + glue) }],
        };
    };

    return [minorFlap('1', x.side1), minorFlap('2', x.side2), majorFlap('back', x.back), majorFlap('front', x.front)];
}
