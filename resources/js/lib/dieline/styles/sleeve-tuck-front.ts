import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 150120 "Sleeve box (tuck front)", observed on the public detail page
 * (no login) on 2026-12-23:
 * https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-box-tuck-front-box-dieline-150120
 *
 * Recorded reference (Manufacture dimensions, 300 x 200 x 60 mm):
 * - default stock 350g white paperboard, t = 0.5 mm, design area 763.0 x 584.75 mm
 * - 350g art paper, t = 0.32 mm, design area 763.0 x 583.94 mm
 * - E-flute, t = 1.5 mm, design area 773.0 x 588.75 mm
 * - detail defaults (mm): corner flaps N = 80, locking tabs/slots K = 50.8,
 *   inner side panels DC = 61.5, lid side flaps M = 59.5, front flap side
 *   flaps TRH = 52, sleeve band LX = 200, sleeve glue flap G = 19,
 *   tray-to-sleeve spacing = 20, bleed = 3.
 * - every white/kraft grade was selected one by one and the preview
 *   regenerated; corrugated grades other than E-flute were listed but not
 *   individually selected, so their allowances below are extrapolated and
 *   UNVERIFIED. No Pacdora export was downloaded; the internal panel split is
 *   a local reconstruction calibrated to the three design areas above, not a
 *   verified sub-millimetre match of the reference tooling.
 *
 * Two pieces on one sheet: a tray whose back wall carries the lid and whose
 * front wall carries the tuck-front flap, plus a separate sleeve band that
 * wraps the width x depth cross-section. The design area is the cut outline
 * plus the 3 mm bleed on every side, which the layout below reproduces
 * exactly at the three recorded thicknesses:
 * - sheet height grows 4.5 mm per mm of board up to t = 0.5 and 4 mm per mm
 *   above it (the front tuck flap carries the allowance);
 * - sheet width is fixed on paperboard and grows 10 mm per mm of board above
 *   t = 0.5 (the tray side walls carry it), capped for multiwall board.
 * Every material grade therefore changes the dieline, thickness included.
 */
export const SLEEVE_TUCK_FRONT_150120 = {
    corner: 80,
    lock: 50.8,
    inner: 61.5,
    lidSide: 59.5,
    frontSide: 52,
    glue: 19,
    spacing: 20,
    bleed: 3,
} as const;

export type SleeveTuckFrontFlaps = {
    corner: number;
    lock: number;
    inner: number;
    lidSide: number;
    frontSide: number;
    band: number;
    glue: number;
    spacing: number;
    bleed: number;
};

/** Flap defaults/limits (mm) for the editor's Flap Details tab. */
export function sleeveTuckFrontFlapSpecs(params: BoxParams): Record<keyof SleeveTuckFrontFlaps, [number, number, number]> {
    const { L, W, D } = dims(params);
    const F = SLEEVE_TUCK_FRONT_150120;
    return {
        corner: [Math.min(F.corner, W * 0.4), 5, Math.max(10, W * 0.6)],
        lock: [Math.min(F.lock, W * 0.3), 5, Math.max(10, W * 0.5)],
        inner: [Math.min(F.inner, D + 10), 5, Math.max(10, D * 2)],
        lidSide: [Math.min(F.lidSide, D + 10), 5, Math.max(10, D * 2)],
        frontSide: [Math.min(F.frontSide, D + 10), 5, Math.max(10, D * 2)],
        band: [W, 20, Math.max(30, L)],
        glue: [F.glue, 5, 60],
        spacing: [F.spacing, 0, 100],
        bleed: [F.bleed, 0, 10],
    };
}

function resolveFlaps(params: BoxParams): SleeveTuckFrontFlaps {
    const specs = sleeveTuckFrontFlapSpecs(params);
    const given = params.flapSizes ?? {};
    const keys = {
        corner: 'sleeveCorner',
        lock: 'sleeveLock',
        inner: 'sleeveInner',
        lidSide: 'sleeveLidSide',
        frontSide: 'sleeveFrontSide',
        band: 'sleeveBand',
        glue: 'sleeveGlue',
        spacing: 'partGap',
        bleed: 'bleed',
    } as const;
    const out = {} as SleeveTuckFrontFlaps;
    for (const key of Object.keys(specs) as (keyof SleeveTuckFrontFlaps)[]) {
        const [fallback, min, max] = specs[key];
        const value = given[keys[key]];
        out[key] = clamp(typeof value === 'number' && Number.isFinite(value) ? toMm(value, params.unit) : fallback, min, max);
    }
    return out;
}

/** Front tuck flap depth: TRH plus this template's thickness allowance. */
function frontFlapDepth(frontSide: number, t: number): number {
    return frontSide + 4.5 + SLEEVE_TUCK_FRONT_CALIBRATION.heightAllowance(t);
}

/**
 * Thickness calibration for 150120, kept in one place so it can be
 * recalibrated the moment an exact per-grade/per-flute design-area sweep is
 * available. Current points are the three recorded design areas at
 * 300 x 200 x 60 Manufacture (see header): t = 0.32 -> 763.0 x 583.94,
 * t = 0.5 -> 763.0 x 584.75, t = 1.5 -> 773.0 x 588.75. Allowances between
 * and beyond those points are interpolated/extrapolated and UNVERIFIED.
 */
export const SLEEVE_TUCK_FRONT_CALIBRATION = {
    /** Recorded [thickness, designWidth, designHeight] points (mm). */
    points: [
        [0.32, 763.0, 583.94],
        [0.5, 763.0, 584.75],
        [1.5, 773.0, 588.75],
    ] as const,
    /** Extra sheet height from board thickness (front tuck flap carries it). */
    heightAllowance: (t: number): number => 4.5 * Math.min(t, 0.5) + 4 * Math.max(0, t - 0.5),
    /** Extra sheet width from board thickness (tray side walls carry it). */
    widthAllowance: (t: number): number => clamp(10 * Math.max(0, t - 0.5), 0, 60),
};

export function sleeveTuckFrontPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);

    // Tray columns: [inner panel | side wall | centre | side wall | inner panel].
    const sideWall = Math.max(10, D - 3 + SLEEVE_TUCK_FRONT_CALIBRATION.widthAllowance(t) / 2);
    const ext = f.inner + sideWall;
    const cx = ext;
    const trayW = L + 2 * ext;

    // Tray rows: lid, back wall, base, front wall, front tuck flap.
    const tuck = frontFlapDepth(f.frontSide, t);
    const yBack = W;
    const yBase = W + D;
    const yFront = 2 * W + D;
    const yTuck = 2 * W + 2 * D;
    const sheetH = yTuck + tuck;

    const diag = clamp(D * 0.35, 4, Math.min(sideWall, W / 4));
    const notchW = clamp(6 + t, 4, L / 8);
    const notchD = clamp(10 + t, 5, tuck / 3);
    const radius = clamp(tuck / 4, 3, 16);
    const lockSlot = (x: number, y: number): { a: Pt; b: Pt }[] => {
        const len = Math.min(f.lock, W - 8);
        return [{ a: pt(x, y - len / 2), b: pt(x, y + len / 2) }];
    };

    const cornerFlap = (side: 'left' | 'right', row: 'back' | 'front', parent: string, y: number): Panel => {
        const w = Math.min(f.corner, ext - 2);
        const x0 = side === 'left' ? cx - w : cx + L;
        const x1 = side === 'left' ? cx : cx + L + w;
        const inset = clamp(D * 0.3, 3, D / 2);
        const polygon = side === 'left'
            ? [pt(x1, y), pt(x0, y + inset), pt(x0, y + D - inset), pt(x1, y + D)]
            : [pt(x0, y), pt(x1, y + inset), pt(x1, y + D - inset), pt(x0, y + D)];
        return {
            id: `corner-${row}-${side}`,
            name: `Corner Flap ${row} ${side}`,
            polygon,
            hinge: hinge(pt(side === 'left' ? cx : cx + L, y), pt(side === 'left' ? cx : cx + L, y + D)),
            parentId: parent,
            foldAngle: 90,
            foldStage: [0.05, 0.25],
            side: 'outside',
            part: 'tray',
        };
    };

    // Front tuck flap: rounded free corners, side notches for the locking tabs.
    const tuckPolygon: Pt[] = [
        pt(cx, yTuck),
        pt(cx, yTuck + notchD),
        pt(cx + notchW, yTuck + notchD),
        pt(cx + notchW, yTuck + tuck - radius),
    ];
    for (let i = 1; i <= 4; i++) {
        const a = Math.PI - (i / 4) * (Math.PI / 2);
        tuckPolygon.push(pt(cx + notchW + radius + radius * Math.cos(a), yTuck + tuck - radius + radius * Math.sin(a)));
    }
    tuckPolygon.push(pt(cx + L - notchW - radius, yTuck + tuck));
    for (let i = 1; i <= 4; i++) {
        const a = Math.PI / 2 - (i / 4) * (Math.PI / 2);
        tuckPolygon.push(pt(cx + L - notchW - radius + radius * Math.cos(a), yTuck + tuck - radius + radius * Math.sin(a)));
    }
    tuckPolygon.push(
        pt(cx + L - notchW, yTuck + notchD),
        pt(cx + L, yTuck + notchD),
        pt(cx + L, yTuck),
    );

    const tray: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(cx, yBase, L, W), foldAngle: 0, side: 'outside', part: 'tray' },
        {
            id: 'back', name: 'Back', polygon: rect(cx, yBack, L, D),
            hinge: hinge(pt(cx, yBase), pt(cx + L, yBase)), parentId: 'base',
            foldAngle: 90, foldStage: [0.1, 0.3], side: 'outside', part: 'tray',
        },
        {
            id: 'front', name: 'Front', polygon: rect(cx, yFront, L, D),
            hinge: hinge(pt(cx, yFront), pt(cx + L, yFront)), parentId: 'base',
            foldAngle: 90, foldStage: [0.1, 0.3], side: 'outside', part: 'tray',
        },
        {
            id: 'lid', name: 'Lid', polygon: rect(cx, 0, L, W),
            hinge: hinge(pt(cx, yBack), pt(cx + L, yBack)), parentId: 'back',
            foldAngle: 90, foldStage: [0.55, 0.85], side: 'outside', part: 'tray',
        },
        {
            id: 'front-tuck', name: 'Front Tuck Flap', polygon: tuckPolygon,
            hinge: hinge(pt(cx, yTuck), pt(cx + L, yTuck)), parentId: 'front',
            foldAngle: 90, foldStage: [0.7, 1], foldFollow: 'tuck', side: 'outside', part: 'tray',
        },
        // Lid side flaps (M), inset by the board thickness so they clear the walls.
        {
            id: 'lid-side-left', name: 'Lid Side Flap Left',
            polygon: rect(cx - f.lidSide, t, f.lidSide, W - 2 * t),
            hinge: hinge(pt(cx, t), pt(cx, W - t)), parentId: 'lid',
            foldAngle: 90, foldStage: [0.5, 0.7], side: 'outside', part: 'tray',
        },
        {
            id: 'lid-side-right', name: 'Lid Side Flap Right',
            polygon: rect(cx + L, t, f.lidSide, W - 2 * t),
            hinge: hinge(pt(cx + L, t), pt(cx + L, W - t)), parentId: 'lid',
            foldAngle: 90, foldStage: [0.5, 0.7], side: 'outside', part: 'tray',
        },
        cornerFlap('left', 'back', 'back', yBack),
        cornerFlap('right', 'back', 'back', yBack),
        cornerFlap('left', 'front', 'front', yFront),
        cornerFlap('right', 'front', 'front', yFront),
        // Side walls with the inner side panels (DC) folding back over them.
        {
            id: 'side-left', name: 'Side Left',
            polygon: [pt(cx, yBase), pt(cx - sideWall, yBase + diag), pt(cx - sideWall, yBase + W - diag), pt(cx, yBase + W)],
            hinge: hinge(pt(cx, yBase), pt(cx, yBase + W)), parentId: 'base',
            foldAngle: 90, foldStage: [0.15, 0.4], side: 'outside', part: 'tray',
            slits: lockSlot(cx - sideWall / 2, yBase + W / 2),
        },
        {
            id: 'inner-left', name: 'Inner Side Panel Left',
            polygon: [
                pt(cx - sideWall, yBase + diag), pt(cx - ext, yBase + diag + t),
                pt(cx - ext, yBase + W - diag - t), pt(cx - sideWall, yBase + W - diag),
            ],
            hinge: hinge(pt(cx - sideWall, yBase + diag), pt(cx - sideWall, yBase + W - diag)), parentId: 'side-left',
            foldAngle: 180, foldStage: [0.4, 0.6], side: 'inside', part: 'tray',
        },
        {
            id: 'side-right', name: 'Side Right',
            polygon: [pt(cx + L, yBase), pt(cx + L + sideWall, yBase + diag), pt(cx + L + sideWall, yBase + W - diag), pt(cx + L, yBase + W)],
            hinge: hinge(pt(cx + L, yBase), pt(cx + L, yBase + W)), parentId: 'base',
            foldAngle: 90, foldStage: [0.15, 0.4], side: 'outside', part: 'tray',
            slits: lockSlot(cx + L + sideWall / 2, yBase + W / 2),
        },
        {
            id: 'inner-right', name: 'Inner Side Panel Right',
            polygon: [
                pt(cx + L + sideWall, yBase + diag), pt(cx + L + ext, yBase + diag + t),
                pt(cx + L + ext, yBase + W - diag - t), pt(cx + L + sideWall, yBase + W - diag),
            ],
            hinge: hinge(pt(cx + L + sideWall, yBase + diag), pt(cx + L + sideWall, yBase + W - diag)), parentId: 'side-right',
            foldAngle: 180, foldStage: [0.4, 0.6], side: 'inside', part: 'tray',
        },
        // Front flap side flaps (TRH): the locking tabs beside the tuck flap.
        {
            id: 'front-side-left', name: 'Front Side Flap Left',
            polygon: rect(cx + notchW - f.frontSide, yTuck + notchD, f.frontSide, tuck - notchD),
            hinge: hinge(pt(cx + notchW, yTuck + notchD), pt(cx + notchW, yTuck + tuck)), parentId: 'front-tuck',
            foldAngle: 90, foldStage: [0.65, 0.85], side: 'outside', part: 'tray',
        },
        {
            id: 'front-side-right', name: 'Front Side Flap Right',
            polygon: rect(cx + L - notchW, yTuck + notchD, f.frontSide, tuck - notchD),
            hinge: hinge(pt(cx + L - notchW, yTuck + notchD), pt(cx + L - notchW, yTuck + tuck)), parentId: 'front-tuck',
            foldAngle: 90, foldStage: [0.65, 0.85], side: 'outside', part: 'tray',
        },
    ];

    // Sleeve band (LX wide), wrapping the W x D cross-section with a glue flap.
    // Side panels carry one board thickness so the band clears the tray walls.
    const xS = trayW + f.spacing;
    const sleeveSide = D + t;
    const sleeveH = 2 * W + 2 * sleeveSide + f.glue;
    const yS = sheetH - sleeveH;
    const yTop = yS;
    const ySideA = yTop + W;
    const yBottom = ySideA + sleeveSide;
    const ySideB = yBottom + W;
    const yGlue = ySideB + sleeveSide;
    const sleeve: Panel[] = [
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: rect(xS, yBottom, f.band, W), foldAngle: 0, side: 'outside', part: 'sleeve' },
        {
            id: 'sleeve-side-a', name: 'Sleeve Side A', polygon: rect(xS, ySideA, f.band, sleeveSide),
            hinge: hinge(pt(xS, yBottom), pt(xS + f.band, yBottom)), parentId: 'sleeve-bottom',
            foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-top', name: 'Sleeve Top', polygon: rect(xS, yTop, f.band, W),
            hinge: hinge(pt(xS, ySideA), pt(xS + f.band, ySideA)), parentId: 'sleeve-side-a',
            foldAngle: 90, foldStage: [0.35, 0.65], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-side-b', name: 'Sleeve Side B', polygon: rect(xS, ySideB, f.band, sleeveSide),
            hinge: hinge(pt(xS, ySideB), pt(xS + f.band, ySideB)), parentId: 'sleeve-bottom',
            foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-glue', name: 'Sleeve Glue Flap', polygon: rect(xS, yGlue, f.band, f.glue),
            hinge: hinge(pt(xS, yGlue), pt(xS + f.band, yGlue)), parentId: 'sleeve-side-b',
            foldAngle: 90, foldStage: [0.65, 0.9], side: 'inside', part: 'sleeve',
        },
    ];

    return withWindow([...tray, ...sleeve], 'lid', params.options?.window);
}

export function generateSleeveTuckFront(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const panels = sleeveTuckFrontPanels(params);
    const trayW = L + 2 * (f.inner + Math.max(10, D - 3 + SLEEVE_TUCK_FRONT_CALIBRATION.widthAllowance(t) / 2));
    return buildDielineResult(panels, {
        bleed: f.bleed,
        parts: ['tray', 'sleeve'],
        combinedSheet: true,
        sheetLabels: [
            { text: 'Tray', x: 0, y: -6, width: trayW },
            { text: 'Sleeve', x: trayW + f.spacing, y: -6, width: f.band },
        ],
        sizes: {
            inner: { length: Math.max(1, L - 2 * t), width: Math.max(1, W - 2 * t), depth: Math.max(1, D - t) },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 2 * t, width: W + 2 * t, depth: D + t },
            foldOffset: t,
        },
    });
}
