import type { BottomStyle, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect } from '../geometry';
import { chamferFlap, clamp, DOWN, flap, hinge, pacdoraDustFlap, pacdoraLidPolygon, pacdoraTuckFlap } from './parts';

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
    return [
        {
            id: 'bottom-lid',
            name: 'Bottom Lid',
            polygon: pacdoraLidPolygon(pt(xl, D), pt(xl + L, D), DOWN, W, Math.min(6, L * 0.07), 0.5),
            hinge: hinge(pt(xl, D), pt(xl + L, D)),
            parentId: lidOn,
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-tuck',
            name: 'Bottom Tuck',
            polygon: pacdoraTuckFlap(pt(xl, D + W), pt(xl + L, D + W), DOWN, tuck, Math.min(11, tuck * 0.7), 1.2, Math.min(6, L * 0.07), 0.5),
            hinge: hinge(pt(xl + Math.min(6, L * 0.07), D + W - 0.5), pt(xl + L - Math.min(6, L * 0.07), D + W - 0.5)),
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
function snapLockBottom(x: WallRow, L: number, W: number, D: number, t: number): Panel[] {
    const half = W / 2;
    const taper = Math.min(half * 0.2, L * 0.1);
    const tongueW = L * 0.4;
    const tongueH = clamp(W * 0.22, 6, 25);
    const tongueChamfer = tongueH * 0.4;
    const xbc = x.back + L / 2;
    const xfc = x.front + L / 2;
    const slotW = tongueW + 2;
    const slotH = Math.max(2 * t + 1, 2);
    const side = Math.min(L * 0.4, W * 1.2);
    const sideBack = side * 0.15;
    const sideFront = Math.min(side * 0.8, W * 0.35);

    return [
        {
            id: 'bottom-side-1',
            name: 'Bottom Flap Side 1',
            polygon: flap(pt(x.side1, D), pt(x.side1 + W, D), DOWN, side, sideBack, sideFront),
            hinge: hinge(pt(x.side1, D), pt(x.side1 + W, D)),
            parentId: 'side-1',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'bottom-side-2',
            name: 'Bottom Flap Side 2',
            polygon: flap(pt(x.side2, D), pt(x.side2 + W, D), DOWN, side, sideFront, sideBack),
            hinge: hinge(pt(x.side2, D), pt(x.side2 + W, D)),
            parentId: 'side-2',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'bottom-back',
            name: 'Bottom Flap Back (tongue)',
            polygon: [
                pt(x.back, D),
                pt(x.back + taper, D + half),
                pt(xbc - tongueW / 2, D + half),
                pt(xbc - tongueW / 2 + tongueChamfer, D + half + tongueH),
                pt(xbc + tongueW / 2 - tongueChamfer, D + half + tongueH),
                pt(xbc + tongueW / 2, D + half),
                pt(x.back + L - taper, D + half),
                pt(x.back + L, D),
            ],
            hinge: hinge(pt(x.back, D), pt(x.back + L, D)),
            parentId: 'back',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom-front',
            name: 'Bottom Flap Front (slot)',
            polygon: flap(pt(x.front, D), pt(x.front + L, D), DOWN, half, taper),
            hinge: hinge(pt(x.front, D), pt(x.front + L, D)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
            holes: [rect(xfc - slotW / 2, D + half - tongueH * 0.85 - slotH / 2, slotW, slotH)],
        },
    ];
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
