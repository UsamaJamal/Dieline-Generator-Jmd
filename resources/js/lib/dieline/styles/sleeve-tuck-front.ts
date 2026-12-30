import sections from '../reference/sleeve150120Sections.json';
import { traceSection, sectionPath } from '../sectionPath';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect, segmentToPath, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, hinge, piecewiseMeasured } from './parts';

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
 *   tray-to-sleeve spacing = 20, bleed = 5 (DXF bleed layer, white custom t0.2 and A-flute t5).
 * - every white/kraft grade was selected one by one and the preview
 *   regenerated; corrugated grades other than E-flute were listed but not
 *   individually selected, so their allowances below are extrapolated and
 *   UNVERIFIED. No Pacdora export was downloaded; the internal panel split is
 *   a local reconstruction calibrated to the three design areas above, not a
 *   verified sub-millimetre match of the reference tooling.
 *
 * Two pieces on one sheet: a tray whose back wall carries the lid and whose
 * front wall carries the tuck-front flap, plus a separate sleeve band that
 * wraps the width x depth cross-section. Live Pacdora DXFs downloaded
 * 2026-12-28 (sess-2374348698, duplicate copy offset +30/+60 removed):
 * - white custom t = 0.2: box 543 x 580.2, sleeve 200 x 548.5
 *   (panels 19 / 202.6 / 62.4 / 202.6 / 61.9), overall cut 763 x 583.4,
 *   bleed bounds 773 x 593.4 (bleed 5);
 * - A-flute t = 5: box 574 x 580, sleeve 200 x 595
 *   (panels 19 / 217 / 72 / 217 / 70), overall cut 794 x 603.5,
 *   bleed bounds 804 x 613.5 (bleed 5).
 * Together with the recorded design areas (t0.32 763x583.94, t0.5
 * 763x584.75 with sleeve 200x551.5, E-flute t1.5 773x588.75) these pin the
 * piecewise calibration below exactly at every measured point; between
 * points it is interpolation and NOT claimed as Pacdora-verified.
 */
export const SLEEVE_TUCK_FRONT_150120 = {
    corner: 80,
    lock: 50.8,
    inner: 61.5,
    lidSide: 59.5,
    frontSide: 52,
    glue: 19,
    spacing: 20,
    bleed: 5,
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
        inner: [D + (F.inner - 60), 5, Math.max(10, D * 2)],
        lidSide: [Math.max(5, D + F.lidSide - 60), 5, Math.max(10, D * 2)],
        frontSide: [Math.max(5, D + F.frontSide - 60), 5, Math.max(10, D * 2)],
        band: [Math.round(2 * L / 3), 20, Math.max(30, L)],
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

/** Front tuck flap depth: TRH plus the tray height allowance. */
function frontFlapDepth(frontSide: number, t: number): number {
    return frontSide + 8 + t;
}

/**
 * Thickness calibration for 150120 from measured Pacdora points only:
 * overall cut [t, width, height] = [0.2,763,583.4] white-custom DXF,
 * [0.32,763,583.94] art-350, [0.5,763,584.75] white-350,
 * [1.5,773,588.75] E-flute, [5,794,603.5] A-flute DXF.
 * Sleeve height [t, height] = [0.2,548.5], [0.5,551.5], [5,595].
 * Piecewise-linear between measured points (interpolation, unverified);
 * exact at every measured point.
 */
export const SLEEVE_TUCK_FRONT_CALIBRATION = {
    points: [
        [0.2, 763.0, 583.4],
        [0.32, 763.0, 583.94],
        [0.5, 763.0, 584.75],
        [1.5, 773.0, 588.75],
        [5, 794.0, 603.5],
    ] as const,
    sleevePoints: [
        [0.2, 548.5],
        [0.5, 551.5],
        [5, 595.0],
    ] as const,
    /**
     * Extra tray width from board thickness (side walls carry it). Live
     * Pacdora 2026-12-28: tray stays 543 wide through paper/custom t0.8
     * (white-400 t0.55 screenshot 543x580.55, sleeve 200x552), then
     * 549/550/553/554/562/568/574 at t1/1.2/1.5/2/3/4/4.5-5. Piecewise
     * between those measured anchors; exact at each anchor.
     */
    widthAllowance: (t: number): number => {
        const anchors: [number, number][] = [[0.8,0],[1,6],[1.2,7],[1.5,10],[2,11],[3,19],[4,25],[4.5,31],[5,31]];
        if (t <= anchors[0][0]) return 0;
        for (let i=1;i<anchors.length;i++) {
            if (t <= anchors[i][0]) {
                const [t0,v0]=anchors[i-1], [t1,v1]=anchors[i];
                return v0 + (v1-v0)*(t-t0)/(t1-t0);
            }
        }
        return 31;
    },
    /**
     * Sleeve-height step correction (mm) vs the raw panel sum. Pacdora
     * sleeve is STEPPED, not linear: live 2026-12-28 custom kraft t0.6
     * sleeve 552 (ours was 552.5), t0.7 Pacdora 553 (ours 553.5),
     * t0.8 554, then 556/558/561/566/576/586 at t1/1.2/1.5/2/3/4 and
     * 590/595 at t4.5/5. Raw panel sum is 546.5+10t (t<=2), so from
     * t0.6 the sleeve is 0.5 shorter; delta returns to 0 at t3/t5.
     * Piecewise between measured anchors; exact at each anchor.
     */
    sleeveDelta: (t: number): number => {
        const anchors: [number, number][] = [[0.55,0],[0.6,-0.5],[2,-0.5],[3,0],[4,0.5],[4.5,-0.25],[5,0]];
        if (t <= anchors[0][0]) return 0;
        for (let i=1;i<anchors.length;i++) {
            if (t <= anchors[i][0]) {
                const [t0,v0]=anchors[i-1], [t1,v1]=anchors[i];
                return v0 + (v1-v0)*(t-t0)/(t1-t0);
            }
        }
        return 0;
    },
    /** Extra overall height from board thickness (sleeve offset carries it). */
    heightAllowance: (t: number): number =>
        t <= 0.5 ? 4.5 * t : t <= 1.5 ? 2.25 + 4 * (t - 0.5) : 6.25 + (14.75 / 3.5) * (Math.min(t, 5) - 1.5),
};

// Die-cut API sections, 2026-12-29. Kraft 120g at L300 checked
// independently at L323. The other calipers were sampled at L323.
// Only the sleeve's far edge follows both the length and the band growth.
function sleeveSection(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const section = sections[String(t) as keyof typeof sections];
    if (!section || !params.measuredEditorStock || params.options?.window) return;
    const ref = section.input;
    if (W !== ref.width || D !== ref.height || L < 300 ||
        Object.keys(params.flapSizes ?? {}).some(k => k !== 'standard' && k !== 'bleed') ||
        resolveFlaps(params).bleed !== ref.bleed) return;
    const dx = L - ref.length;
    const bandGrowth = resolveFlaps(params).band - Math.round(2 * ref.length / 3);
    const moveX = (x:number) => x + (x > 270 ? dx : 0) + (x > 663 ? bandGrowth : 0);
    const folds = section.folds.map(([x,y,u,v]) => hinge(pt(moveX(x),y),pt(moveX(u),v)));
    const double = 'LL' in section.faces;
    const faces: Record<string,number[][]> = section.faces;
    const layout: Record<string, [string, number?, string?]> = {
        base: ['H'], back: ['FB',12], front: ['HB',13], lid: ['F',6],
        'front-tuck': ['FT',4,'lid'], 'lid-side-left': ['FL',7], 'lid-side-right': ['FR',5],
        'corner-back-left': ['FBL',10], 'corner-back-right': ['FBR',11],
        'corner-front-left': ['HBL',14], 'corner-front-right': ['HBR',15],
        'front-side-left': ['FTL',9], 'front-side-right': ['FTR',8],
        'inner-left': ['HL',22], 'inner-right': ['HR',23],
        'side-left': ['L',19], 'side-right': ['R',16],
        'sleeve-bottom': ['TF'], 'sleeve-side-a': ['TFT',0], 'sleeve-top': ['TH',1],
        'sleeve-side-b': ['THT',2,'sleeve-top'], 'sleeve-glue': ['TFB',3,'sleeve-bottom'],
    };
    if (double) Object.assign(layout, {
        'side-left': ['L',23], 'side-right': ['R',20],
        'spine-left': ['LL',18,'side-left'], 'spine-right': ['RR',19,'side-right'],
        'inner-left': ['HL',16,'spine-left'], 'inner-right': ['HR',17,'spine-right'],
    });
    function panel(p: Panel): Panel {
        const [face, i, parentId] = layout[p.id];
        const polygon: Pt[] = [];
        traceSection(faces[face], (x,y) => polygon.push(pt(moveX(x),y)), .005);
        if (polygon[0].x === polygon.at(-1)!.x && polygon[0].y === polygon.at(-1)!.y) polygon.pop();
        const result = { ...p, polygon, slits: undefined };
        if (i === undefined) return result;
        const score = folds[i];
        const split = face === 'L' || face === 'R';
        return { ...result, parentId: parentId ?? p.parentId,
            hinge: split ? hinge(score.a,folds[i+2].b) : score,
            hingeGaps: split ? [hinge(score.b,folds[i+1].a),hinge(folds[i+1].b,folds[i+2].a)] : undefined };
    }
    // Keep open knife slits open. The bleed origin has already been removed.
    const paths = (commands: number[][]) => sectionPath(commands,moveX,y=>y);
    return { panel, double, folds, paths, cut: section.cut, bleed: section.bleed };
}

export function sleeveTuckFrontPanels(params: BoxParams): Panel[] {
    const { L, W, D, t: board } = dims(params);
    // 150120: the die-cut engine applies .20 to the .14 kraft grade.
    const t = params.measuredEditorStock === 'kraft-120g' ? Math.max(.2, board) : board;
    const f = resolveFlaps(params);

    // Tray columns: [inner panel | side wall | centre | side wall | inner panel].
    const sideWall = Math.max(10, D + SLEEVE_TUCK_FRONT_CALIBRATION.widthAllowance(t) / 2);
    const ext = f.inner + sideWall;
    const cx = ext;
    const trayW = L + 2 * ext;

    // Tray rows: lid, back wall, base, front wall, front tuck flap.
    const tuck = frontFlapDepth(f.frontSide, t);
    const yBack = W;
    const yBase = W + D;
    const yFront = 2 * W + D;
    const yTuck = 2 * W + 2 * D;
    const trayH = yTuck + tuck;
    // Overall sheet height is the measured Pacdora overall (sleeve sits
    // lower than the tray top); at the factory size 582.5 + allowance.
    // API LX = 200 at L300 and 215 at L323. Calibrate the sleeve
    // placement separately from the tray. The measured extension beyond
    // 2W + 2D depends on board thickness at each band width. Interpolate
    // between observed placements, without extrapolating beyond them.
    const standard = 62.5 + SLEEVE_TUCK_FRONT_CALIBRATION.heightAllowance(t);
    const extended = piecewiseMeasured(t,
        [0.2, 0.26, 0.55, 1, 1.2, 1.5, 3, 4, 5],
        [68.2, 68.21, 70.675, 73.5, 75.2, 77.25, 88.5, 96, 102.5]);
    // API L300 and L323 return identical vertical fold positions.
    // Legacy DXF documents use the original sleeve placement.
    const placement = params.measuredEditorStock ? extended : standard;
    const sheetH = Math.max(trayH, 2 * W + 2 * D + placement + (f.frontSide - 52));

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

    // Sleeve band (LX wide), wrapping the W x D cross-section with a glue
    // flap. Panel sizes from the DXFs: large = W + 2 + 3t (202.6 at t0.2,
    // 217 at t5), side A = D + 2 + 2t (62.4 / 72), side B = D + 1.5 + 2t
    // up to t2 then +1.5/mm (61.9 / 70), glue 19. Sleeve height is exact
    // at t0.2 (548.5), t0.5 (551.5) and t5 (595).
    const xS = trayW + f.spacing;
    const sleeveLarge = W + 2 + 3 * Math.min(t, 5);
    const sleeveSideA = D + 2 + 2 * Math.min(t, 5);
    const sleeveSideB = D + 1.5 + 2 * Math.min(t, 2) + 1.5 * Math.max(0, Math.min(t, 5) - 2)
        + SLEEVE_TUCK_FRONT_CALIBRATION.sleeveDelta(t);
    const sleeveH = 2 * sleeveLarge + sleeveSideA + sleeveSideB + f.glue;
    const yS = sheetH - sleeveH;
    const yTop = yS;
    const ySideA = yTop + sleeveLarge;
    const yBottom = ySideA + sleeveSideA;
    const ySideB = yBottom + sleeveLarge;
    const yGlue = ySideB + sleeveSideB;
    const sleeve: Panel[] = [
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: rect(xS, yBottom, f.band, sleeveLarge), foldAngle: 0, side: 'outside', part: 'sleeve' },
        {
            id: 'sleeve-side-a', name: 'Sleeve Side A', polygon: rect(xS, ySideA, f.band, sleeveSideA),
            hinge: hinge(pt(xS, yBottom), pt(xS + f.band, yBottom)), parentId: 'sleeve-bottom',
            foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-top', name: 'Sleeve Top', polygon: rect(xS, yTop, f.band, sleeveLarge),
            hinge: hinge(pt(xS, ySideA), pt(xS + f.band, ySideA)), parentId: 'sleeve-side-a',
            foldAngle: 90, foldStage: [0.35, 0.65], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-side-b', name: 'Sleeve Side B', polygon: rect(xS, ySideB, f.band, sleeveSideB),
            hinge: hinge(pt(xS, ySideB), pt(xS + f.band, ySideB)), parentId: 'sleeve-bottom',
            foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside', part: 'sleeve',
        },
        {
            id: 'sleeve-glue', name: 'Sleeve Glue Flap', polygon: rect(xS, yGlue, f.band, f.glue),
            hinge: hinge(pt(xS, yGlue), pt(xS + f.band, yGlue)), parentId: 'sleeve-side-b',
            foldAngle: 90, foldStage: [0.65, 0.9], side: 'inside', part: 'sleeve',
        },
    ];

    const section = sleeveSection(params);
    if (section) {
        if (section.double) {
            for (const side of ['left','right']) {
                const inner = tray.find(p => p.id === 'inner-'+side)!;
                inner.foldAngle = 90;
                tray.push({ ...inner, id:'spine-'+side, name:'Spine '+side });
            }
        }
        return [...tray, ...sleeve].map(section.panel);
    }
    return withWindow([...tray, ...sleeve], 'lid', params.options?.window);
}

export function generateSleeveTuckFront(params: BoxParams): DielineResult {
    const { L, W, D, t: board } = dims(params);
    // 150120: the die-cut engine applies .20 to the .14 kraft grade.
    const t = params.measuredEditorStock === 'kraft-120g' ? Math.max(.2, board) : board;
    const f = resolveFlaps(params);
    const panels = sleeveTuckFrontPanels(params);
    const trayW = L + 2 * (f.inner + Math.max(10, D + SLEEVE_TUCK_FRONT_CALIBRATION.widthAllowance(t) / 2));
    const sheet = buildDielineResult(panels, {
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
    const section = sleeveSection(params);
    return section ? {
        ...sheet, cutPath: section.paths(section.cut), creasePaths: section.folds.map(segmentToPath),
        bleedPath: section.paths(section.bleed), dxfBleed: true,
    } : sheet;
}
