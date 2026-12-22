import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round, signedArea, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { burgerPrint } from './burger158140';
import { clamp, dims, fillet, flap, hinge, LEFT, RIGHT } from './parts';

/**
 * Base + four walls, with corner flaps on the front and back walls that fold inside the
 * side walls. Shared by the tray and the burger box. Origin at the base's top-left.
 *
 *          [flap][ back ][flap]
 *    [left]      [ base ]      [right]
 *          [flap][ front][flap]
 */
export function trayPanels(L: number, W: number, D: number): Panel[] {
    const corner = Math.min(W * 0.45, D);
    const cornerTaper = Math.min(corner * 0.35, D * 0.3);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
    ];

    // Corner flaps: tapered on the free (rim) end so they clear the side wall's fold.
    const corners: [string, string, number, number, number][] = [
        // id, parent, hinge x, y from, y to (y from = base side, y to = rim side)
        ['back-left', 'back', 0, 0, -D],
        ['back-right', 'back', L, 0, -D],
        ['front-left', 'front', 0, W, W + D],
        ['front-right', 'front', L, W, W + D],
    ];
    for (const [id, parentId, x, y0, y1] of corners) {
        const out = x === 0 ? LEFT : RIGHT;
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(x, y0), pt(x, y1), out, corner, 0, cornerTaper),
            hinge: hinge(pt(x, y0), pt(x, y1)),
            parentId,
            foldAngle: 90,
            side: 'inside',
        });
    }

    return panels;
}

/**
 * Erecting order of a corner-flap tray, the way hands or a tray former do it, squeezed into
 * [0, end] of the slider: front and back walls rise, their corner flaps fold in square to them
 * (into the side walls' planes), and only then do the side walls rise outside the flaps. A flap
 * still swinging while a side wall rises would cut through it (its base edge runs along the
 * base). Panels with other ids keep their own stage.
 */
export function withTrayStages(panels: Panel[], end = 1): Panel[] {
    const at = (a: number, b: number): [number, number] => [a * end, b * end];
    const stage = (id: string): [number, number] | undefined => {
        if (id === 'back' || id === 'front') return at(0, 0.4);
        if (id.startsWith('corner-')) return at(0.3, 0.62);
        if (id === 'left' || id === 'right') return at(0.62, 1);
        return undefined;
    };
    return panels.map((p) => {
        const foldStage = stage(p.id);
        return foldStage ? { ...p, foldStage } : p;
    });
}

/**
 * Pacdora-style Open Tray (`media_1796389228807_b93eb17a.png`):
 * - Base with two C-shaped locking slits
 * - Full-width front/back walls with rectangular corner dust flaps (clean slot gap)
 * - Double-walled rollover left/right sides: outer wall -> inner wall -> narrow floor tuck flap
 */
export function openTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const innerD = Math.max(10, D - 1.5);
    const tuckW = clamp(D * 0.55, 14, 28);
    const flapW = Math.min(D * 1.3, W * 0.45);
    const rimGap = Math.min(2.5, D * 0.12);

    // Two C-shaped locking/finger slits on base matching the uploaded reference
    const slitX = Math.min(L * 0.25, tuckW + 6);
    const slitR = Math.min(7, W * 0.06);
    const slitArm = Math.min(6, W * 0.05);
    const cy = W / 2;
    const polySlits = (pts: Pt[]) => pts.slice(0, -1).map((a, i) => ({ a, b: pts[i + 1] }));
    const leftSlitPts = [
        pt(slitX, cy - slitR - slitArm),
        ...arcPts(slitX, cy, slitR, -Math.PI / 2, -Math.PI * 1.5, 8),
        pt(slitX, cy + slitR + slitArm),
    ];
    const rightSlitPts = [
        pt(L - slitX, cy - slitR - slitArm),
        ...arcPts(L - slitX, cy, slitR, -Math.PI / 2, Math.PI / 2, 8),
        pt(L - slitX, cy + slitR + slitArm),
    ];

    const panels: Panel[] = [
        {
            id: 'base',
            name: 'Base',
            polygon: rect(0, 0, L, W),
            slits: [...polySlits(leftSlitPts), ...polySlits(rightSlitPts)],
            foldAngle: 0,
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
        },
        // Left double-walled rollover side (3 vertical fold lines: 0, -D, -D - innerD)
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.55, 0.72],
            side: 'outside',
        },
        {
            id: 'left-inner',
            name: 'Left Inner',
            polygon: rect(-D - innerD, 0, innerD, W),
            hinge: hinge(pt(-D, 0), pt(-D, W)),
            parentId: 'left',
            foldAngle: 180,
            foldStage: [0.72, 0.88],
            side: 'outside',
        },
        {
            id: 'left-tuck',
            name: 'Left Floor Tuck',
            polygon: rect(-D - innerD - tuckW, 0, tuckW, W),
            hinge: hinge(pt(-D - innerD, 0), pt(-D - innerD, W)),
            parentId: 'left-inner',
            foldAngle: -90,
            foldStage: [0.86, 1],
            side: 'outside',
        },
        // Right double-walled rollover side (3 vertical fold lines: L, L + D, L + D + innerD)
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.55, 0.72],
            side: 'outside',
        },
        {
            id: 'right-inner',
            name: 'Right Inner',
            polygon: rect(L + D, 0, innerD, W),
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'right',
            foldAngle: 180,
            foldStage: [0.72, 0.88],
            side: 'outside',
        },
        {
            id: 'right-tuck',
            name: 'Right Floor Tuck',
            polygon: rect(L + D + innerD, 0, tuckW, W),
            hinge: hinge(pt(L + D + innerD, 0), pt(L + D + innerD, W)),
            parentId: 'right-inner',
            foldAngle: -90,
            foldStage: [0.86, 1],
            side: 'outside',
        },
        // Four rectangular corner dust flaps with clean slot clearance
        {
            id: 'corner-back-left',
            name: 'Corner Flap back left',
            polygon: [pt(0, -rimGap), pt(-flapW, -rimGap), pt(-flapW, -D), pt(0, -D)],
            hinge: hinge(pt(0, -rimGap), pt(0, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-back-right',
            name: 'Corner Flap back right',
            polygon: [pt(L, -D), pt(L + flapW, -D), pt(L + flapW, -rimGap), pt(L, -rimGap)],
            hinge: hinge(pt(L, -rimGap), pt(L, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-front-left',
            name: 'Corner Flap front left',
            polygon: [pt(0, W + rimGap), pt(0, W + D), pt(-flapW, W + D), pt(-flapW, W + rimGap)],
            hinge: hinge(pt(0, W + rimGap), pt(0, W + D)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-front-right',
            name: 'Corner Flap front right',
            polygon: [pt(L, W + rimGap), pt(L + flapW, W + rimGap), pt(L + flapW, W + D), pt(L, W + D)],
            hinge: hinge(pt(L, W + rimGap), pt(L, W + D)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
    ];

    return panels;
}

export function generateTray(params: BoxParams): DielineResult {
    const bleed = params.flapSizes?.bleed;
    return buildDielineResult(fastFoodTrayPanels(params), { bleed: typeof bleed === 'number' && Number.isFinite(bleed) ? clamp(toMm(bleed, params.unit), 0, 10) : 5 });
}

/**
 * Exact Pacdora `fast_food_tray_box` (.ai) dieline:
 * - Base + front/back walls (0.5mm corner inset) with 4 corner dust flaps (3mm rim clearance & inner notch)
 * - Double-walled rollover left/right sides: outer wall -> 3mm top rim (1mm taper) -> inner wall -> floor tuck (~L/2)
 */
export function fastFoodTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const detail = (key: 'trayRim' | 'trayInnerInset' | 'trayFoldOffset', fallback: number, min: number, max: number) => {
        const value = params.flapSizes?.[key];
        return clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, min, max);
    };
    const inset = detail('trayFoldOffset', 0.5, 0, Math.min(5, D / 8));
    const rimW = detail('trayRim', 3, 0.5, Math.min(10, D / 3));
    const innerInset = detail('trayInnerInset', 1, 0, Math.min(5, W / 8));
    const innerD = Math.max(10, D - 1.5);
    const tuckW = Math.max(12, Math.min(L * 0.49, L / 2 - rimW));
    const requestedFlap = params.flapSizes?.trayFlap;
    const flapW = typeof requestedFlap === 'number' && Number.isFinite(requestedFlap)
        ? clamp(toMm(requestedFlap, params.unit), 3, Math.max(3, Math.min(W * 0.48, D * 3)))
        : Math.round(Math.min(D * 1.55, W * 0.48));
    const rimGap = Math.min(3, D * 0.15);

    return [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(inset, -D, L - 2 * inset, D),
            hinge: hinge(pt(inset, 0), pt(L - inset, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(inset, W, L - 2 * inset, D),
            hinge: hinge(pt(inset, W), pt(L - inset, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.3],
            side: 'outside',
        },
        // Left double-walled rollover side
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.52, 0.66],
            side: 'outside',
        },
        {
            id: 'left-rim',
            name: 'Left Rim',
            polygon: [pt(-D, 0), pt(-D, W), pt(-D - rimW, W - innerInset), pt(-D - rimW, innerInset)],
            hinge: hinge(pt(-D, 0), pt(-D, W)),
            parentId: 'left',
            foldAngle: 90,
            foldStage: [0.68, 0.8],
            side: 'outside',
        },
        {
            id: 'left-inner',
            name: 'Left Inner',
            polygon: rect(-D - rimW - innerD, innerInset, innerD, W - 2 * innerInset),
            hinge: hinge(pt(-D - rimW, innerInset), pt(-D - rimW, W - innerInset)),
            parentId: 'left-rim',
            foldAngle: 90,
            foldStage: [0.74, 0.88],
            side: 'outside',
        },
        {
            id: 'left-tuck',
            name: 'Left Floor Tuck',
            polygon: rect(-D - rimW - innerD - tuckW, innerInset, tuckW, W - 2 * innerInset),
            hinge: hinge(pt(-D - rimW - innerD, innerInset), pt(-D - rimW - innerD, W - innerInset)),
            parentId: 'left-inner',
            foldAngle: -90,
            foldStage: [0.56, 0.7],
            side: 'outside',
        },
        // Right double-walled rollover side
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.52, 0.66],
            side: 'outside',
        },
        {
            id: 'right-rim',
            name: 'Right Rim',
            polygon: [pt(L + D, 0), pt(L + D + rimW, innerInset), pt(L + D + rimW, W - innerInset), pt(L + D, W)],
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'right',
            foldAngle: 90,
            foldStage: [0.82, 0.94],
            side: 'outside',
        },
        {
            id: 'right-inner',
            name: 'Right Inner',
            polygon: rect(L + D + rimW, innerInset, innerD, W - 2 * innerInset),
            hinge: hinge(pt(L + D + rimW, innerInset), pt(L + D + rimW, W - innerInset)),
            parentId: 'right-rim',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'outside',
        },
        {
            id: 'right-tuck',
            name: 'Right Floor Tuck',
            polygon: rect(L + D + rimW + innerD, innerInset, tuckW, W - 2 * innerInset),
            hinge: hinge(pt(L + D + rimW + innerD, innerInset), pt(L + D + rimW + innerD, W - innerInset)),
            parentId: 'right-inner',
            foldAngle: -90,
            foldStage: [0.56, 0.7],
            side: 'outside',
        },
        // Four corner dust flaps with 3mm rim clearance & inner notch
        {
            id: 'corner-back-left',
            name: 'Corner Flap back left',
            polygon: [
                pt(inset, -0.9),
                pt(-2.5, -rimGap),
                pt(-flapW, -rimGap),
                pt(-flapW, -D + 0.5),
                pt(0, -D + 0.5),
                pt(inset, -D),
            ],
            hinge: hinge(pt(inset, 0), pt(inset, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-back-right',
            name: 'Corner Flap back right',
            polygon: [
                pt(L - inset, -D),
                pt(L, -D + 0.5),
                pt(L + flapW, -D + 0.5),
                pt(L + flapW, -rimGap),
                pt(L + 2.5, -rimGap),
                pt(L - inset, -0.9),
            ],
            hinge: hinge(pt(L - inset, 0), pt(L - inset, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-front-left',
            name: 'Corner Flap front left',
            polygon: [
                pt(inset, W + 0.9),
                pt(inset, W + D),
                pt(0, W + D - 0.5),
                pt(-flapW, W + D - 0.5),
                pt(-flapW, W + rimGap),
                pt(-2.5, W + rimGap),
            ],
            hinge: hinge(pt(inset, W), pt(inset, W + D)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
        {
            id: 'corner-front-right',
            name: 'Corner Flap front right',
            polygon: [
                pt(L - inset, W + 0.9),
                pt(L + 2.5, W + rimGap),
                pt(L + flapW, W + rimGap),
                pt(L + flapW, W + D - 0.5),
                pt(L, W + D - 0.5),
                pt(L - inset, W + D),
            ],
            hinge: hinge(pt(L - inset, W), pt(L - inset, W + D)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.3, 0.55],
            side: 'inside',
        },
    ];
}

/** Smooth quarter-arc points around (cx, cy) from startAngle to endAngle. */
function arcPts(cx: number, cy: number, r: number, startAngle: number, endAngle: number, steps = 5): Pt[] {
    const pts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / steps;
        pts.push(pt(round(cx + r * Math.cos(a), 3), round(cy + r * Math.sin(a), 3)));
    }
    return pts;
}

/** Pacdora's bleed on the burger box, in mm. */
const BURGER_BLEED = 5;

/**
 * Burger box laid out like Pacdora's 103 × 107 × 73 mm clamshell, all sizes in mm. Two open trays,
 * hinged along the middle of the back. Every wall leans out 10°: its ends run 10° off square, and
 * so do the creases of the dust flaps beside it.
 *
 *             [flap][lid-front][flap]
 *   [lid-left]      [   lid   ]      [lid-right]
 *             [flap][back-upp.][flap]
 *             [flap][  back   ][flap]
 *       [left]      [  base   ]      [right]
 *             [flap][  front  ][flap]
 *
 * - the lid's walls and both halves of the back are half the depth, the base's walls reach past
 *   them: the side walls by 10, the front by its lock (two hooks behind the lid walls' teeth);
 * - a dust flap reaches 10 less than half the depth, and runs 3 clear of the wall beside it.
 */
export function burgerPanels(params: BoxParams, cornerSegments = 12): Panel[] {
    const { L, W, D } = dims(params);
    const half = D / 2;
    const slope = Math.tan((10 * Math.PI) / 180);
    // The sizes below are the ones Pacdora draws; they shrink on a box too small to hold them.
    const s = Math.min(1, half / 25, W / 70, L / 70);
    const tooth = (20 / 3) * s;
    const sideH = half + 10 * s;
    // Where a dust flap starts along its crease, so that its edge runs 3 clear of the wall beside it.
    const gap = (3 * s * Math.hypot(1, slope)) / (1 - slope * slope);
    const lidTop = -D - W;

    /** Both sides of the box: `points` are [out from the side's crease, y], the right side mirrors the left. */
    const onSide = (side: 'left' | 'right', points: [number, number][]): Pt[] => {
        const poly = points.map(([out, y]) => pt(round(side === 'left' ? -out : L + out, 3), round(y, 3)));
        return signedArea(poly) < 0 ? poly.reverse() : poly;
    };
    /** Where the crease of the dust flap beside (x, y) starts and ends; the wall's outline has both points. */
    const creaseEnds = (side: 'left' | 'right', y: number, dir: 1 | -1): [Pt, Pt] => {
        const at = (v: number): [number, number] => [v * slope, y + dir * v];
        return [onSide(side, [at(gap)])[0], onSide(side, [at(half)])[0]];
    };
    const round2d = (points: Pt[], at: number, r: number) => fillet(points, at, r, cornerSegments);
    const raw = (points: Pt[]): [number, number][] => points.map((p) => [p.x, p.y]);

    // A dust flap: out from its wall's crease, away from the box's crease at `y` in direction `dir`.
    // Two flaps lie along each side wall, so neither may pass its middle.
    const flapW = Math.min(half - 10 * s, W / 2 - 1);
    const dustFlap = (id: string, name: string, side: 'left' | 'right', parentId: string, y: number, dir: 1 | -1, foldAngle = 95): Panel => {
        const tip = gap + (flapW - gap * slope) * slope;
        const points = round2d([pt(gap * slope, gap), pt(flapW, tip), pt(half * slope, half)], 1, 5 * s);
        const at = (v: number) => y + dir * v;
        return {
            id,
            name,
            polygon: onSide(
                side,
                raw(points).map(([x, v]): [number, number] => [x, at(v)]),
            ),
            hinge: hinge(...creaseEnds(side, y, dir)),
            parentId,
            foldAngle,
            side: 'inside',
        };
    };

    const SIDES = ['left', 'right'] as const;
    const edge = { left: 0, right: L };

    const base: Panel = { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' };

    // The base's side walls close outside the lid's, with rounded corners. Past the front dust flap
    // the front end comes back in, clear of the lock.
    const walls = SIDES.map((side): Panel => {
        const out = [pt(0, 0), pt(sideH, -sideH * slope), pt(sideH, W), pt(flapW, W + flapW * slope), pt(0, W)];
        return {
            id: side,
            name: side === 'left' ? 'Left' : 'Right',
            polygon: onSide(side, raw(round2d(round2d(out, 2, 5 * s), 1, 5 * s))),
            hinge: hinge(pt(edge[side], 0), pt(edge[side], W)),
            parentId: 'base',
            // A degree further out than the lid's, which close inside them.
            foldAngle: 79,
            side: 'outside',
        };
    });

    // The front wall and its lock: a slot cut in from each side, and a 45° hook past it.
    const lock = (side: 'left' | 'right'): Pt[] => {
        const top = half + 2 * tooth;
        // Pacdora draws the right hook longer than the left.
        const hook = (side === 'right' ? half + tooth : half) * slope + 5 * s;
        const points = [pt(half * slope, half), pt((half * slope) / 2, half + tooth), pt(hook, half + tooth), pt(hook - tooth, top)];
        const poly = round2d(points, 2, s).map((p) => pt(round(side === 'left' ? -p.x : L + p.x, 3), round(W + p.y, 3)));
        return side === 'left' ? poly.reverse() : poly;
    };
    const front: Panel = {
        id: 'front',
        name: 'Front',
        polygon: [pt(0, W), pt(L, W), creaseEnds('right', W, 1)[0], ...lock('right'), ...lock('left'), creaseEnds('left', W, 1)[0]],
        hinge: hinge(pt(0, W), pt(L, W)),
        parentId: 'base',
        // Lean the Q wall out so it closes outside the lid front.
        foldAngle: 78,
        side: 'outside',
    };

    // The back, in two halves either side of the middle crease.
    const mid = { left: creaseEnds('left', 0, -1), right: creaseEnds('right', 0, -1) };
    const midUpper = { left: creaseEnds('left', -D, 1), right: creaseEnds('right', -D, 1) };
    const middle = hinge(mid.left[1], mid.right[1]);
    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: [pt(0, 0), ...mid.left, ...[...mid.right].reverse(), pt(L, 0)],
        hinge: hinge(pt(0, 0), pt(L, 0)),
        parentId: 'base',
        foldAngle: 68,
        side: 'outside',
    };
    const backUpper: Panel = {
        id: 'back-upper',
        name: 'Back Upper',
        polygon: [pt(0, -D), pt(L, -D), ...midUpper.right, ...[...midUpper.left].reverse()],
        hinge: middle,
        parentId: 'back',
        foldAngle: 44,
        side: 'outside',
    };

    const lid: Panel = {
        id: 'lid',
        name: 'Lid',
        polygon: rect(0, lidTop, L, W),
        hinge: hinge(pt(0, -D), pt(L, -D)),
        parentId: 'back-upper',
        foldAngle: 68,
        side: 'outside',
    };
    const lip = { left: creaseEnds('left', lidTop, -1), right: creaseEnds('right', lidTop, -1) };
    const lidFront: Panel = {
        id: 'lid-front',
        name: 'Lid Front Lip',
        polygon: [pt(0, lidTop), ...lip.left, ...[...lip.right].reverse(), pt(L, lidTop)],
        hinge: hinge(pt(0, lidTop), pt(L, lidTop)),
        parentId: 'lid',
        foldAngle: 80,
        side: 'outside',
    };
    // The lid's side walls, each with a 45° tooth at the front corner that the front's hook locks behind.
    const lidWalls = SIDES.map((side): Panel => {
        const shoulder = half * slope + 1.57 * s;
        const points = [
            pt(0, lidTop),
            pt(half - tooth, lidTop - (half - tooth) * slope),
            pt(half - tooth, lidTop - shoulder - tooth),
            pt(half, lidTop - shoulder),
            pt(half, -D + half * slope),
            pt(0, -D),
        ];
        return {
            id: `lid-${side}`,
            name: side === 'left' ? 'Lid Left Lip' : 'Lid Right Lip',
            polygon: onSide(side, raw(round2d(points, 2, s))),
            hinge: hinge(pt(edge[side], lidTop), pt(edge[side], -D)),
            parentId: 'lid',
            foldAngle: 80,
            side: 'outside',
        };
    });

    const panels: Panel[] = [
        base,
        ...walls,
        front,
        ...SIDES.map((side) => dustFlap(`corner-front-${side}`, `Corner Flap front ${side}`, side, 'front', W, 1)),
        back,
        backUpper,
        ...SIDES.flatMap((side) => [
            dustFlap(`corner-back-${side}`, `Corner Flap back ${side}`, side, 'back', 0, -1),
            dustFlap(`corner-back-upper-${side}`, `Corner Flap back upper ${side}`, side, 'back-upper', -D, 1),
        ]),
        lid,
        lidFront,
        // Close to the lid's side walls, clear of the front that comes up between them.
        ...SIDES.map((side) => dustFlap(`lid-corner-${side}`, `Lid Corner ${side}`, side, 'lid-front', lidTop, -1, 91)),
        ...lidWalls,
    ];
    // Anchor the lower tray and swing the opposite half over it.
    return panels.map((panel): Panel => {
        if (panel.id === 'lid') return { ...panel, parentId: undefined, hinge: undefined, foldAngle: 0 };
        if (panel.id === 'back-upper') return { ...panel, parentId: 'lid', hinge: lid.hinge };
        if (panel.id === 'back') return { ...panel, parentId: 'back-upper', hinge: backUpper.hinge };
        if (panel.id === 'base') return { ...panel, parentId: 'back', hinge: back.hinge, foldAngle: 90 };
        return panel;
    });
}

export function generateBurger(params: BoxParams): DielineResult {
    const print = burgerPrint(params);
    if (!print) return buildDielineResult(burgerPanels(params), { bleed: BURGER_BLEED });

    // Finer chords on the eight rounded flaps and both pairs of locks.
    const result = buildDielineResult(burgerPanels(params, 24), {
        bleed: print.bleedPath ? 0 : print.bleed, tidyBleed: true,
    });
    return {
        ...result, bleed: print.bleed, dxfBleed: print.bleed > 0,
        bleedPath: print.bleed ? print.bleedPath ?? result.bleedPath : '',
    };
}

/** Pacdora narrows the sleeve's last side wall by a constant 0.5 mm (live-measured on 240012, see below). */
const SLEEVE_LAST_WALL_TRIM = 0.5;

/**
 * Paper sleeve net from the supplied Pacdora artwork. Length runs along the tube; the
 * cross-section is width × depth. The flat net is laid out as:
 *
 *    [glue][bottom][side][top][side]
 */
export function sleevePanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const take = (key: 'sleeveGlue' | 'sleeveThumb' | 'sleeveThumbOffset', fallback: number, min: number, max: number) => {
        const value = params.flapSizes?.[key];
        return clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, min, max);
    };
    const glue = take('sleeveGlue', 7.5, 2, Math.min(30, L / 3));
    const gt = clamp(params.flapSizes?.sleeveGT ?? 15, 0, 45);
    const glueTrim = Math.min(D / 3, glue * Math.tan(gt * Math.PI / 180));
    const tabWidth = 2 * take('sleeveThumb', 8, 0, Math.min(L / 4, D / 2));
    const tabStart = take('sleeveThumbOffset', 8, 0, L / 4);
    const tabbedFace = (x: number, width: number, height: number, offset: number): Pt[] => {
        const start = x + offset;
        const radius = tabWidth / 2;
        const centerX = start + radius;
        const arc: Pt[] = [];
        for (let i = 0; i <= 12; i++) {
            const angle = Math.PI - (Math.PI * i) / 12;
            arc.push(pt(centerX + radius * Math.cos(angle), radius * Math.sin(angle)));
        }
        return [pt(x, 0), pt(start, 0), ...arc, pt(start + tabWidth, 0), pt(x + width, 0), pt(x + width, height), pt(x, height)];
    };

    // Sleeve wrap around the L × W box cross-section, with H running through the strip height.
    const xGlue = 0;
    const xBottom = glue;
    const xSideRight = xBottom + L;
    const xTop = xSideRight + W;
    const xSideLeft = xTop + L;
    // Pacdora trims the sleeve's last side wall by a constant 0.5 mm so its edge meets the glue
    // seam; the sheet's right edge is at glue + 2L + 2W − 0.5. Live-measured on Pacdora 240012 via
    // the Chrome extension (2026-12-20): 55×9×105 t0.42 = 135×105, glue 7.5, last wall 8.5 = W − 0.5.
    // This is the same systemic last-wall trim the plain tucks apply (tuck.ts, paper board t < 0.8).
    const lastWall = Math.max(0, W - SLEEVE_LAST_WALL_TRIM);

    return [
        { id: 'top', name: 'Top', polygon: tabbedFace(xTop, L, D, L - tabStart - tabWidth), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: rect(xSideLeft, 0, lastWall, D),
            hinge: hinge(pt(xSideLeft, 0), pt(xSideLeft, D)),
            parentId: 'top',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: rect(xSideRight, 0, W, D),
            hinge: hinge(pt(xTop, 0), pt(xTop, D)),
            parentId: 'top',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'bottom',
            name: 'Bottom',
            polygon: tabbedFace(xBottom, L, D, tabStart),
            hinge: hinge(pt(xSideRight, 0), pt(xSideRight, D)),
            parentId: 'side-right',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: [pt(xGlue, glueTrim), pt(xBottom, 0), pt(xBottom, D), pt(xGlue, D - glueTrim)],
            hinge: hinge(pt(xBottom, 0), pt(xBottom, D)),
            parentId: 'bottom',
            foldAngle: 90,
            side: 'inside',
        },
    ];
}

export function generateSleeve(params: BoxParams): DielineResult {
    const value = params.flapSizes?.bleed;
    return buildDielineResult(sleevePanels(params), { bleed: typeof value === 'number' && Number.isFinite(value) ? clamp(toMm(value, params.unit), 0, 10) : 3 });
}
