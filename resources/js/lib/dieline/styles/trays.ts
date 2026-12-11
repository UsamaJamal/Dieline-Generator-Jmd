import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, flap, hinge, LEFT, RIGHT } from './parts';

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
    return buildDielineResult(fastFoodTrayPanels(params));
}

/**
 * Exact Pacdora `fast_food_tray_box` (.ai) dieline:
 * - Base + front/back walls (0.5mm corner inset) with 4 corner dust flaps (3mm rim clearance & inner notch)
 * - Double-walled rollover left/right sides: outer wall -> 3mm top rim (1mm taper) -> inner wall -> floor tuck (~L/2)
 */
export function fastFoodTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const inset = Math.min(0.5, L * 0.01);
    const rimW = Math.max(2, Math.min(3.5, t * 2 + 2));
    const innerD = Math.max(10, D - 1.5);
    const tuckW = Math.max(12, Math.min(L * 0.49, L / 2 - rimW));
    const flapW = Math.min(D * 1.55, W * 0.48);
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
            polygon: [pt(-D, 0), pt(-D, W), pt(-D - rimW, W - 1), pt(-D - rimW, 1)],
            hinge: hinge(pt(-D, 0), pt(-D, W)),
            parentId: 'left',
            foldAngle: 90,
            foldStage: [0.68, 0.8],
            side: 'outside',
        },
        {
            id: 'left-inner',
            name: 'Left Inner',
            polygon: rect(-D - rimW - innerD, 1, innerD, W - 2),
            hinge: hinge(pt(-D - rimW, 1), pt(-D - rimW, W - 1)),
            parentId: 'left-rim',
            foldAngle: 90,
            foldStage: [0.74, 0.88],
            side: 'outside',
        },
        {
            id: 'left-tuck',
            name: 'Left Floor Tuck',
            polygon: rect(-D - rimW - innerD - tuckW, 1, tuckW, W - 2),
            hinge: hinge(pt(-D - rimW - innerD, 1), pt(-D - rimW - innerD, W - 1)),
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
            polygon: [pt(L + D, 0), pt(L + D + rimW, 1), pt(L + D + rimW, W - 1), pt(L + D, W)],
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'right',
            foldAngle: 90,
            foldStage: [0.82, 0.94],
            side: 'outside',
        },
        {
            id: 'right-inner',
            name: 'Right Inner',
            polygon: rect(L + D + rimW, 1, innerD, W - 2),
            hinge: hinge(pt(L + D + rimW, 1), pt(L + D + rimW, W - 1)),
            parentId: 'right-rim',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'outside',
        },
        {
            id: 'right-tuck',
            name: 'Right Floor Tuck',
            polygon: rect(L + D + rimW + innerD, 1, tuckW, W - 2),
            hinge: hinge(pt(L + D + rimW + innerD, 1), pt(L + D + rimW + innerD, W - 1)),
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

/**
 * Burger box (Pacdora clamshell style):
 * - Base + rounded left/right walls + tapered front wall with bottom locking notches
 * - Rounded triangular front corner dust flaps
 * - Back wall with mid-crease and bowtie V-notched corner gussets
 * - Lid with wide locking side lips (notched top corners) and tapered front tuck lip
 */
export function burgerPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const c = t; // lid side clearance
    const lidTop = -D - W - c;

    // Wall / flap proportions matching Pacdora's clamshell burger box while closing fully at depth D
    const sideW = clamp(D * 0.56, 22, 56);
    const frontD = clamp(D * 0.56, 20, 56);
    const sideFlare = Math.min(4.5, W * 0.045, sideW * 0.14);
    const sideR = Math.min(5.5, sideW * 0.16, W * 0.1);
    // Outward-flaring wall tapers (so 2D creases flare outward < > and 3D walls meet with zero corner gap)
    const frontOutTaper = Math.min(4.5, L * 0.04, frontD * 0.12);
    const frontLockY = Math.min(8.5, frontD * 0.18);
    const frontHookOut = Math.min(3.2, frontD * 0.08);

    const gussetW = Math.min(sideW * 0.56, W * 0.28);
    const gussetMidOut = Math.min(4.5, gussetW * 0.22);
    const gussetR = Math.min(4.5, gussetW * 0.25, D * 0.1);

    // The reference lid walls reach roughly half the box depth.
    const lipSide = clamp(D * 0.5, 18, 56);
    const lipFront = clamp(D * 0.50, 16, 50);
    const lidFrontOut = Math.min(4.5, L * 0.04, lipFront * 0.12);
    const lidToothW = Math.min(6, lipSide * 0.18);
    const lidToothRise = Math.min(3.5, W * 0.04);
    const lidToothH = lidToothRise + Math.min(7, W * 0.07);
    const lidWingW = Math.max(8, Math.min(lipSide - lidToothW - 3.5, clamp(D * 0.56, 18, 56) * 0.52));
    const lidWingR = Math.min(4.5, lidWingW * 0.25);
    const lidWingGap = 0.5;
    const lidCornerStartY = 1.6;
    const lidCornerStartX = lidFrontOut * (lidCornerStartY / lipFront) + 0.01;
    // Keep the flap's lower cut parallel to, and clear of, the side lip's sloping top edge.
    const lidWingClearY = lidCornerStartY + (lidToothRise * (lidWingW - lidWingR - lidCornerStartX)) / (lipSide - lidToothW) + lidWingGap;
    const frontCornerW = Math.max(8, Math.min(sideW * 0.52, W * 0.24));
    const frontCornerR = Math.min(4.5, frontCornerW * 0.25);
    const frontCornerStartY = 2.8;
    const frontCornerStartX = frontOutTaper * (frontCornerStartY / (frontD - frontLockY)) + 0.01;
    const backClear = sideFlare + 1.2;

    // 1. Base
    const base: Panel = { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' };

    // 2. Left & Right walls (smooth rounded side walls, wider than lid side lips)
    const leftWall: Panel = {
        id: 'left',
        name: 'Left',
        polygon: [
            pt(0, 0),
            pt(0, W),
            pt(-sideW * 0.62, W + sideFlare),
            pt(-sideW + sideR, W + sideFlare * 0.45),
            ...arcPts(-sideW + sideR, W + sideFlare * 0.45 - sideR, sideR, Math.PI / 2, Math.PI),
            ...arcPts(-sideW + sideR, -sideFlare + sideR, sideR, Math.PI, Math.PI * 1.5),
            pt(-sideW + sideR, -sideFlare),
        ],
        hinge: hinge(pt(0, 0), pt(0, W)),
        parentId: 'base',
        foldAngle: 81,
        side: 'outside',
    };

    const rightWall: Panel = {
        id: 'right',
        name: 'Right',
        polygon: [
            pt(L, 0),
            pt(L + sideW - sideR, -sideFlare),
            ...arcPts(L + sideW - sideR, -sideFlare + sideR, sideR, -Math.PI / 2, 0),
            ...arcPts(L + sideW - sideR, W + sideFlare * 0.45 - sideR, sideR, 0, Math.PI / 2),
            pt(L + sideW - sideR, W + sideFlare * 0.45),
            pt(L + sideW * 0.62, W + sideFlare),
            pt(L, W),
        ],
        hinge: hinge(pt(L, 0), pt(L, W)),
        parentId: 'base',
        foldAngle: 81,
        side: 'outside',
    };

    // 3. Front wall (outward-flared creases and straight-edged locking ears)
    const frontWall: Panel = {
        id: 'front',
        name: 'Front',
        polygon: [
            pt(0, W),
            pt(L, W),
            pt(L + frontOutTaper, W + frontD - frontLockY),
            pt(L + frontOutTaper - 2.2, W + frontD - frontLockY * 0.45),
            pt(L + frontOutTaper + frontHookOut, W + frontD - frontLockY * 0.45),
            pt(L + frontOutTaper + frontHookOut, W + frontD - frontLockY * 0.2),
            pt(L + frontOutTaper + 1.2, W + frontD),
            pt(-frontOutTaper - 1.2, W + frontD),
            pt(-frontOutTaper - frontHookOut, W + frontD - frontLockY * 0.2),
            pt(-frontOutTaper - frontHookOut, W + frontD - frontLockY * 0.45),
            pt(-frontOutTaper + 2.2, W + frontD - frontLockY * 0.45),
            pt(-frontOutTaper, W + frontD - frontLockY),
        ],
        hinge: hinge(pt(0, W), pt(L, W)),
        parentId: 'base',
        foldAngle: 81,
        side: 'outside',
    };

    // 4. Front corner dust flaps (tucked strictly inside left/right walls)
    const frontCornerLeft: Panel = {
        id: 'corner-front-left',
        name: 'Corner Flap front left',
        polygon: [
            pt(-frontCornerStartX, W + frontCornerStartY),
            pt(-frontCornerW + frontCornerR, W + sideFlare + lidWingGap),
            ...arcPts(-frontCornerW + frontCornerR, W + sideFlare + lidWingGap + frontCornerR, frontCornerR, -Math.PI / 2, -Math.PI * 1.1),
            pt(-frontOutTaper, W + frontD - frontLockY),
        ],
        hinge: hinge(pt(-frontCornerStartX, W + frontCornerStartY), pt(-frontOutTaper, W + frontD - frontLockY)),
        parentId: 'front',
        foldAngle: 95,
        side: 'inside',
    };

    const frontCornerRight: Panel = {
        id: 'corner-front-right',
        name: 'Corner Flap front right',
        polygon: [
            pt(L + frontCornerStartX, W + frontCornerStartY),
            pt(L + frontOutTaper, W + frontD - frontLockY),
            ...arcPts(L + frontCornerW - frontCornerR, W + sideFlare + lidWingGap + frontCornerR, frontCornerR, Math.PI * 0.1, -Math.PI / 2),
        ],
        hinge: hinge(pt(L + frontCornerStartX, W + frontCornerStartY), pt(L + frontOutTaper, W + frontD - frontLockY)),
        parentId: 'front',
        foldAngle: 95,
        side: 'inside',
    };

    // 5. Back wall split along horizontal mid-crease (outward mid-flare < > matching Pacdora)
    const backWall: Panel = {
        id: 'back',
        name: 'Back',
        polygon: [
            pt(0, 0),
            pt(L, 0),
            pt(L, -3),
            pt(L + gussetMidOut, -D / 2),
            pt(-gussetMidOut, -D / 2),
            pt(0, -3),
        ],
        hinge: hinge(pt(0, 0), pt(L, 0)),
        parentId: 'base',
        foldAngle: 68,
        side: 'outside',
    };

    const backUpper: Panel = {
        id: 'back-upper',
        name: 'Back Upper',
        polygon: [
            pt(-gussetMidOut, -D / 2),
            pt(L + gussetMidOut, -D / 2),
            pt(L, -D + 3),
            pt(L, -D),
            pt(0, -D),
            pt(0, -D + 3),
        ],
        hinge: hinge(pt(-gussetMidOut, -D / 2), pt(L + gussetMidOut, -D / 2)),
        parentId: 'back',
        foldAngle: 44,
        side: 'outside',
    };

    // 6. Back bowtie V-notched corner gussets (tucked strictly inside left/right & lid-left/lid-right walls)
    const backCornerLeft: Panel = {
        id: 'corner-back-left',
        name: 'Corner Flap back left',
        polygon: [
            pt(0, -3),
            pt(-gussetW + gussetR, -backClear),
            ...arcPts(-gussetW + gussetR, -backClear - gussetR, gussetR, Math.PI / 2, Math.PI * 1.15),
            pt(-gussetMidOut, -D / 2),
        ],
        hinge: hinge(pt(0, -3), pt(-gussetMidOut, -D / 2)),
        parentId: 'back',
        foldAngle: 105,
        side: 'inside',
    };

    const backCornerUpperLeft: Panel = {
        id: 'corner-back-upper-left',
        name: 'Corner Flap back upper left',
        polygon: [
            pt(-gussetMidOut, -D / 2),
            ...arcPts(-gussetW + gussetR, -D + 5.0 + gussetR, gussetR, Math.PI * 0.85, Math.PI * 1.5),
            pt(-gussetW + gussetR, -D + 5.0),
            pt(0, -D + 2.8),
        ],
        hinge: hinge(pt(-gussetMidOut, -D / 2), pt(0, -D + 2.8)),
        parentId: 'back-upper',
        foldAngle: 105,
        side: 'inside',
    };

    const backCornerRight: Panel = {
        id: 'corner-back-right',
        name: 'Corner Flap back right',
        polygon: [
            pt(L, -3),
            pt(L + gussetMidOut, -D / 2),
            ...arcPts(L + gussetW - gussetR, -backClear - gussetR, gussetR, -Math.PI * 0.15, Math.PI / 2),
            pt(L + gussetW - gussetR, -backClear),
        ],
        hinge: hinge(pt(L, -3), pt(L + gussetMidOut, -D / 2)),
        parentId: 'back',
        foldAngle: 105,
        side: 'inside',
    };

    const backCornerUpperRight: Panel = {
        id: 'corner-back-upper-right',
        name: 'Corner Flap back upper right',
        polygon: [
            pt(L + gussetMidOut, -D / 2),
            pt(L, -D + 2.8),
            pt(L + gussetW - gussetR, -D + 5.0),
            ...arcPts(L + gussetW - gussetR, -D + 5.0 + gussetR, gussetR, -Math.PI / 2, Math.PI * 0.15),
        ],
        hinge: hinge(pt(L + gussetMidOut, -D / 2), pt(L, -D + 2.8)),
        parentId: 'back-upper',
        foldAngle: 105,
        side: 'inside',
    };

    // 7. Lid
    const lid: Panel = {
        id: 'lid',
        name: 'Lid',
        polygon: rect(-c, lidTop, L + 2 * c, W + c),
        hinge: hinge(pt(0, -D), pt(L, -D)),
        parentId: 'back-upper',
        foldAngle: 68,
        side: 'outside',
    };

    // 8. Lid front tuck lip (outward-flared trapezoid \   / matching Pacdora)
    const lidFront: Panel = {
        id: 'lid-front',
        name: 'Lid Front Lip',
        polygon: [
            pt(-c, lidTop),
            pt(-c - lidFrontOut, lidTop - lipFront),
            pt(L + c + lidFrontOut, lidTop - lipFront),
            pt(L + c, lidTop),
        ],
        hinge: hinge(pt(-c, lidTop), pt(L + c, lidTop)),
        parentId: 'lid',
        foldAngle: 84,
        side: 'outside',
    };

    const lidCornerLeft: Panel = {
        id: 'lid-corner-left',
        name: 'Lid Corner left',
        polygon: [
            pt(-c - lidCornerStartX, lidTop - lidCornerStartY),
            pt(-c - lidWingW + lidWingR, lidTop - lidWingClearY),
            ...arcPts(-c - lidWingW + lidWingR, lidTop - lidWingClearY - lidWingR, lidWingR, Math.PI / 2, Math.PI * 1.1),
            pt(-c - lidFrontOut, lidTop - lipFront),
        ],
        hinge: hinge(pt(-c - lidCornerStartX, lidTop - lidCornerStartY), pt(-c - lidFrontOut, lidTop - lipFront)),
        parentId: 'lid-front',
        foldAngle: 95,
        side: 'inside',
    };

    const lidCornerRight: Panel = {
        id: 'lid-corner-right',
        name: 'Lid Corner right',
        polygon: [
            pt(L + c + lidCornerStartX, lidTop - lidCornerStartY),
            pt(L + c + lidFrontOut, lidTop - lipFront),
            ...arcPts(L + c + lidWingW - lidWingR, lidTop - lidWingClearY - lidWingR, lidWingR, -Math.PI * 0.1, Math.PI / 2),
        ],
        hinge: hinge(pt(L + c + lidCornerStartX, lidTop - lidCornerStartY), pt(L + c + lidFrontOut, lidTop - lipFront)),
        parentId: 'lid-front',
        foldAngle: 95,
        side: 'inside',
    };

    // 9. Lid left & right side lips (narrower than base side walls, with pointed locking teeth at top corners)
    const lidLeft: Panel = {
        id: 'lid-left',
        name: 'Lid Left Lip',
        polygon: [
            pt(-c, -D),
            pt(-c - lipSide, -D + 3.5),
            pt(-c - lipSide, lidTop - lidToothH * 0.55),
            pt(-c - lipSide + lidToothW * 0.9, lidTop - lidToothH),
            pt(-c - lipSide + lidToothW, lidTop - lidToothRise),
            pt(-c, lidTop),
        ],
        hinge: hinge(pt(-c, lidTop), pt(-c, -D)),
        parentId: 'lid',
        foldAngle: 84,
        side: 'outside',
    };

    const lidRight: Panel = {
        id: 'lid-right',
        name: 'Lid Right Lip',
        polygon: [
            pt(L + c, lidTop),
            pt(L + c + lipSide - lidToothW, lidTop - lidToothRise),
            pt(L + c + lipSide - lidToothW * 0.9, lidTop - lidToothH),
            pt(L + c + lipSide, lidTop - lidToothH * 0.55),
            pt(L + c + lipSide, -D + 3.5),
            pt(L + c, -D),
        ],
        hinge: hinge(pt(L + c, lidTop), pt(L + c, -D)),
        parentId: 'lid',
        foldAngle: 84,
        side: 'outside',
    };

    const panels = [
        base,
        leftWall,
        rightWall,
        frontWall,
        frontCornerLeft,
        frontCornerRight,
        backWall,
        backUpper,
        backCornerLeft,
        backCornerUpperLeft,
        backCornerRight,
        backCornerUpperRight,
        lid,
        lidFront,
        lidCornerLeft,
        lidCornerRight,
        lidLeft,
        lidRight,
    ];
    // Anchor the lower tray and swing the opposite half over it.
    return panels.map((panel): Panel => {
        if (panel.id === 'lid') return { ...panel, parentId: undefined, hinge: undefined, foldAngle: 0 };
        if (panel.id === 'back-upper') return { ...panel, parentId: 'lid', hinge: lid.hinge };
        if (panel.id === 'back') return { ...panel, parentId: 'back-upper', hinge: backUpper.hinge };
        if (panel.id === 'base') return { ...panel, parentId: 'back', hinge: backWall.hinge, foldAngle: 90 };
        return panel;
    });
}

export function generateBurger(params: BoxParams): DielineResult {
    return buildDielineResult(burgerPanels(params));
}

/**
 * Paper sleeve net from the supplied Pacdora artwork. Length runs along the tube; the
 * cross-section is width × depth. The flat net is laid out as:
 *
 *    [glue][bottom][side][top][side]
 */
export function sleevePanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const glue = clamp(L * 0.127, 6, 15);
    const tabWidth = Math.min(L * 0.29, 26);
    const tabStart = Math.max(1, L * 0.145);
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

    return [
        { id: 'top', name: 'Top', polygon: tabbedFace(xTop, L, D, L - tabStart - tabWidth), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: rect(xSideLeft, 0, W, D),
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
            polygon: [pt(xGlue, 2), pt(xBottom, 0), pt(xBottom, D), pt(xGlue, D - 2)],
            hinge: hinge(pt(xBottom, 0), pt(xBottom, D)),
            parentId: 'bottom',
            foldAngle: 90,
            side: 'inside',
        },
    ];
}

export function generateSleeve(params: BoxParams): DielineResult {
    return buildDielineResult(sleevePanels(params));
}
