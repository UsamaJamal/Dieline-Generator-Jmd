import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, roundedRect, withWindow } from './options';
import { chamferFlap, clamp, dims, DOWN, flap, hinge, LEFT, RIGHT, UP } from './parts';
import { trayPanels, withTrayStages } from './trays';

/**
 * FEFCO 0425 Self-locking tray with double walls and tab-in-slot locks
 * (`FEFCO_0425_tray_with_double_walls_and_locks.ai`):
 * - Base with 3+3 long-edge slots and 2+2 short-edge slots
 * - All 4 walls have an outer wall -> rim -> inner wall with trapezoidal locking tabs
 * - Corner dust flaps on back & front fold inside left & right double walls
 */
export function selfLockTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const rimW = clamp(t * 4 + 2, 2.5, 5);
    const rimTaper = Math.min(rimW, 4);
    const tabH = clamp(t * 4 + 1.5, 2.5, 4);
    const innerD = Math.max(8, D - tabH);
    const slotH = clamp(t * 4 + 2, 3, 7);
    const slotR = slotH / 2;

    // 3 locking tabs on back/front (centered across L) and 2 on left/right (centered across W)
    const hTabW = clamp(L * 0.12, 14, 36);
    const hChamfer = Math.min(1.5, hTabW * 0.1);
    const hTabXs = [0.16, 0.44, 0.72].map((f) => L * f);
    const vTabW = clamp(W * 0.16, 14, 33);
    const vChamfer = Math.min(1.5, vTabW * 0.1);
    const vTabYs = [0.22, 0.62].map((f) => W * f);

    const slots: Pt[][] = [
        ...hTabXs.flatMap((x) => [
            roundedRect(x - 1, t, hTabW + 2, slotH, slotR),
            roundedRect(x - 1, W - t - slotH, hTabW + 2, slotH, slotR),
        ]),
        ...vTabYs.flatMap((y) => [
            roundedRect(t, y - 1, slotH, vTabW + 2, slotR),
            roundedRect(L - t - slotH, y - 1, slotH, vTabW + 2, slotR),
        ]),
    ];

    const hTabs = (yBase: number, dir: 1 | -1) =>
        hTabXs.flatMap((x) => [
            pt(x, yBase),
            pt(x + hChamfer, yBase + dir * tabH),
            pt(x + hTabW - hChamfer, yBase + dir * tabH),
            pt(x + hTabW, yBase),
        ]);

    const vTabs = (xBase: number, dir: 1 | -1) =>
        vTabYs.flatMap((y) => [
            pt(xBase, y),
            pt(xBase + dir * tabH, y + vChamfer),
            pt(xBase + dir * tabH, y + vTabW - vChamfer),
            pt(xBase, y + vTabW),
        ]);

    const flapW = Math.min(D, W * 0.45);
    const wingOut = flapW + Math.min(3, D * 0.08);
    const flapGap = Math.min(3, D * 0.1);
    const notch = Math.min(3, D * 0.08);

    return [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', holes: slots },
        // Back double wall + rim + 3 locking tabs
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.4, 0.58],
            side: 'outside',
        },
        {
            id: 'back-rim',
            name: 'Back Rim',
            polygon: [pt(0, -D), pt(L, -D), pt(L - rimTaper, -D - rimW), pt(rimTaper, -D - rimW)],
            hinge: hinge(pt(0, -D), pt(L, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.65, 0.76],
            side: 'outside',
        },
        {
            id: 'inner-back',
            name: 'Inner Back Wall',
            polygon: [
                pt(rimTaper, -D - rimW),
                pt(rimTaper, -D - rimW - innerD),
                ...hTabs( -D - rimW - innerD, -1),
                pt(L - rimTaper, -D - rimW - innerD),
                pt(L - rimTaper, -D - rimW),
            ],
            hinge: hinge(pt(rimTaper, -D - rimW), pt(L - rimTaper, -D - rimW)),
            parentId: 'back-rim',
            foldAngle: 90,
            foldStage: [0.72, 0.84],
            side: 'inside',
        },
        // Front double wall + rim + 3 locking tabs
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.4, 0.58],
            side: 'outside',
        },
        {
            id: 'front-rim',
            name: 'Front Rim',
            polygon: [pt(0, W + D), pt(rimTaper, W + D + rimW), pt(L - rimTaper, W + D + rimW), pt(L, W + D)],
            hinge: hinge(pt(0, W + D), pt(L, W + D)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.65, 0.76],
            side: 'outside',
        },
        {
            id: 'inner-front',
            name: 'Inner Front Wall',
            polygon: [
                pt(rimTaper, W + D + rimW),
                pt(L - rimTaper, W + D + rimW),
                pt(L - rimTaper, W + D + rimW + innerD),
                ...hTabs(W + D + rimW + innerD, 1).reverse(),
                pt(rimTaper, W + D + rimW + innerD),
            ],
            hinge: hinge(pt(rimTaper, W + D + rimW), pt(L - rimTaper, W + D + rimW)),
            parentId: 'front-rim',
            foldAngle: 90,
            foldStage: [0.72, 0.84],
            side: 'inside',
        },
        // Left double wall + rim + 2 locking tabs
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.25, 0.45],
            side: 'outside',
        },
        {
            id: 'left-rim',
            name: 'Left Rim',
            polygon: [pt(-D, 0), pt(-D, W), pt(-D - rimW, W - notch), pt(-D - rimW, notch)],
            hinge: hinge(pt(-D, 0), pt(-D, W)),
            parentId: 'left',
            foldAngle: 90,
            foldStage: [0.84, 0.92],
            side: 'outside',
        },
        {
            id: 'inner-left',
            name: 'Inner Left Wall',
            polygon: [
                pt(-D - rimW, notch),
                pt(-D - rimW, W - notch),
                pt(-D - rimW - innerD, W - notch),
                ...vTabs(-D - rimW - innerD, -1).reverse(),
                pt(-D - rimW - innerD, notch),
            ],
            hinge: hinge(pt(-D - rimW, notch), pt(-D - rimW, W - notch)),
            parentId: 'left-rim',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'inside',
        },
        // Right double wall + rim + 2 locking tabs
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.25, 0.45],
            side: 'outside',
        },
        {
            id: 'right-rim',
            name: 'Right Rim',
            polygon: [pt(L + D, 0), pt(L + D + rimW, notch), pt(L + D + rimW, W - notch), pt(L + D, W)],
            hinge: hinge(pt(L + D, 0), pt(L + D, W)),
            parentId: 'right',
            foldAngle: 90,
            foldStage: [0.84, 0.92],
            side: 'outside',
        },
        {
            id: 'inner-right',
            name: 'Inner Right Wall',
            polygon: [
                pt(L + D + rimW, notch),
                pt(L + D + rimW + innerD, notch),
                ...vTabs(L + D + rimW + innerD, 1),
                pt(L + D + rimW + innerD, W - notch),
                pt(L + D + rimW, W - notch),
            ],
            hinge: hinge(pt(L + D + rimW, notch), pt(L + D + rimW, W - notch)),
            parentId: 'right-rim',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'inside',
        },
        // 4 corner dust flaps on left & right (vertical edges at x=0/L are cuts; horizontal edges at y=0/W are creases)
        {
            id: 'corner-back-left',
            name: 'Corner Flap back left',
            polygon: [pt(-flapGap, 0), pt(-flapW, 0), pt(-flapW, -D + flapGap), pt(-flapGap, -D + flapGap)],
            hinge: hinge(pt(-flapGap, 0), pt(-flapW, 0)),
            parentId: 'left',
            foldAngle: 91,
            foldStage: [0, 0.25],
            side: 'inside',
        },
        {
            id: 'corner-back-right',
            name: 'Corner Flap back right',
            polygon: [pt(L + flapGap, 0), pt(L + flapGap, -D + flapGap), pt(L + flapW, -D + flapGap), pt(L + flapW, 0)],
            hinge: hinge(pt(L + flapGap, 0), pt(L + flapW, 0)),
            parentId: 'right',
            foldAngle: 91,
            foldStage: [0, 0.25],
            side: 'inside',
        },
        {
            id: 'corner-front-left',
            name: 'Corner Flap front left',
            polygon: [pt(-flapGap, W), pt(-flapGap, W + D - flapGap), pt(-flapW, W + D - flapGap), pt(-flapW, W)],
            hinge: hinge(pt(-flapGap, W), pt(-flapW, W)),
            parentId: 'left',
            foldAngle: 91,
            foldStage: [0, 0.25],
            side: 'inside',
        },
        {
            id: 'corner-front-right',
            name: 'Corner Flap front right',
            polygon: [pt(L + flapGap, W), pt(L + flapW, W), pt(L + flapW, W + D - flapGap), pt(L + flapGap, W + D - flapGap)],
            hinge: hinge(pt(L + flapGap, W), pt(L + flapW, W)),
            parentId: 'right',
            foldAngle: 91,
            foldStage: [0, 0.25],
            side: 'inside',
        },
        // 4 inner-wall side wings on inner-back & inner-front (fold backward/inward into the box)
        {
            id: 'inner-back-left',
            name: 'Inner Back Wing left',
            polygon: rect(-wingOut, -D - rimW - innerD, wingOut + rimTaper, innerD),
            hinge: hinge(pt(rimTaper, -D - rimW - innerD), pt(rimTaper, -D - rimW)),
            parentId: 'inner-back',
            foldAngle: -92,
            foldStage: [0.45, 0.65],
            side: 'inside',
        },
        {
            id: 'inner-back-right',
            name: 'Inner Back Wing right',
            polygon: rect(L - rimTaper, -D - rimW - innerD, wingOut + rimTaper, innerD),
            hinge: hinge(pt(L - rimTaper, -D - rimW - innerD), pt(L - rimTaper, -D - rimW)),
            parentId: 'inner-back',
            foldAngle: -92,
            foldStage: [0.45, 0.65],
            side: 'inside',
        },
        {
            id: 'inner-front-left',
            name: 'Inner Front Wing left',
            polygon: rect(-wingOut, W + D + rimW, wingOut + rimTaper, innerD),
            hinge: hinge(pt(rimTaper, W + D + rimW), pt(rimTaper, W + D + rimW + innerD)),
            parentId: 'inner-front',
            foldAngle: -92,
            foldStage: [0.45, 0.65],
            side: 'inside',
        },
        {
            id: 'inner-front-right',
            name: 'Inner Front Wing right',
            polygon: rect(L - rimTaper, W + D + rimW, wingOut + rimTaper, innerD),
            hinge: hinge(pt(L - rimTaper, W + D + rimW), pt(L - rimTaper, W + D + rimW + innerD)),
            parentId: 'inner-front',
            foldAngle: -92,
            foldStage: [0.45, 0.65],
            side: 'inside',
        },
    ];
}

export function generateSelfLockTray(params: BoxParams): DielineResult {
    return buildDielineResult(selfLockTrayPanels(params));
}

/**
 * Tuck top tray (cake box, pizza / bakery box): a tray with a lid hinged on the back wall.
 * The lid's front flap tucks down inside the front wall and its side dust flaps drop inside
 * the side walls. Option: `window` in the lid.
 */
/**
 * Tuck top tray (FEFCO 0447 `FEFCO_0447_tray_with_tuck_flaps.ai`):
 * - Base + back wall + front wall (1.5mm corner inset)
 * - Left & right side walls carrying 4 corner dust flaps
 * - Hinged lid on front wall with rounded side dust flaps and shoulder-notched front tuck flap
 */
export function hingedLidTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const inset = Math.min(1.5, L * 0.01);
    const sideW = Math.max(10, D - 1.5);
    const frontD = Math.max(10, D - 1.5);
    const lidTop = W + frontD;
    const lidH = W + 1;
    const lidDustW = Math.max(12, D - 1.5);
    const lidDustR = Math.min(13, lidDustW * 0.25, lidH * 0.15);
    const lidFrontD = Math.max(10, D - 1.5);
    const shoulderW = Math.min(26.5, L * 0.12);
    const shoulderStep = 1.5;

    const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, steps = 6): Pt[] => {
        const out: Pt[] = [];
        for (let i = 0; i <= steps; i++) {
            const a = a0 + ((a1 - a0) * i) / steps;
            out.push(pt(cx + r * Math.cos(a), cy + r * Math.sin(a)));
        }
        return out;
    };

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(inset, -D, L - 2 * inset, D),
            hinge: hinge(pt(inset, 0), pt(L - inset, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.35, 0.52],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(inset, W, L - 2 * inset, frontD),
            hinge: hinge(pt(inset, W), pt(L - inset, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.35, 0.52],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-sideW, 0, sideW, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.28],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, sideW, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.28],
            side: 'outside',
        },
        // 4 corner dust flaps carried by left & right walls
        {
            id: 'corner-left-back',
            name: 'Corner Flap left back',
            polygon: rect(-sideW, -D, sideW, D),
            hinge: hinge(pt(0, 0), pt(-sideW, 0)),
            parentId: 'left',
            foldAngle: 90,
            foldStage: [0.18, 0.38],
            side: 'inside',
        },
        {
            id: 'corner-left-front',
            name: 'Corner Flap left front',
            polygon: rect(-sideW, W, sideW, frontD - 1.5),
            hinge: hinge(pt(0, W), pt(-sideW, W)),
            parentId: 'left',
            foldAngle: 90,
            foldStage: [0.18, 0.38],
            side: 'inside',
        },
        {
            id: 'corner-right-back',
            name: 'Corner Flap right back',
            polygon: rect(L, -D, sideW, D),
            hinge: hinge(pt(L, 0), pt(L + sideW, 0)),
            parentId: 'right',
            foldAngle: 90,
            foldStage: [0.18, 0.38],
            side: 'inside',
        },
        {
            id: 'corner-right-front',
            name: 'Corner Flap right front',
            polygon: rect(L, W, sideW, frontD - 1.5),
            hinge: hinge(pt(L, W), pt(L + sideW, W)),
            parentId: 'right',
            foldAngle: 90,
            foldStage: [0.18, 0.38],
            side: 'inside',
        },
        // Hinged lid on front wall
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(0, lidTop, L, lidH),
            hinge: hinge(pt(0, lidTop), pt(L, lidTop)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.6, 1],
            side: 'outside',
        },
        // Front tuck flap with shoulder notches
        {
            id: 'lid-front',
            name: 'Lid Front Tuck',
            polygon: [
                pt(inset, lidTop + lidH),
                pt(L - inset, lidTop + lidH),
                pt(L - inset, lidTop + lidH + lidFrontD - shoulderStep),
                pt(L - inset - shoulderW, lidTop + lidH + lidFrontD - shoulderStep),
                pt(L - inset - shoulderW, lidTop + lidH + lidFrontD),
                pt(inset + shoulderW, lidTop + lidH + lidFrontD),
                pt(inset + shoulderW, lidTop + lidH + lidFrontD - shoulderStep),
                pt(inset, lidTop + lidH + lidFrontD - shoulderStep),
            ],
            hinge: hinge(pt(inset, lidTop + lidH), pt(L - inset, lidTop + lidH)),
            parentId: 'lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
        // Rounded side dust flaps on lid
        {
            id: 'lid-dust-left',
            name: 'Lid Dust Flap Left',
            polygon: [
                pt(0, lidTop),
                pt(0, lidTop + lidH),
                pt(-lidDustW + lidDustR, lidTop + lidH),
                ...arcPts(-lidDustW + lidDustR, lidTop + lidH - lidDustR, lidDustR, Math.PI / 2, Math.PI),
                ...arcPts(-lidDustW + lidDustR, lidTop + lidDustR, lidDustR, Math.PI, Math.PI * 1.5),
                pt(-lidDustW + lidDustR, lidTop),
            ],
            hinge: hinge(pt(0, lidTop), pt(0, lidTop + lidH)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.48, 0.6],
            side: 'inside',
        },
        {
            id: 'lid-dust-right',
            name: 'Lid Dust Flap Right',
            polygon: [
                pt(L, lidTop),
                pt(L + lidDustW - lidDustR, lidTop),
                ...arcPts(L + lidDustW - lidDustR, lidTop + lidDustR, lidDustR, -Math.PI / 2, 0),
                ...arcPts(L + lidDustW - lidDustR, lidTop + lidH - lidDustR, lidDustR, 0, Math.PI / 2),
                pt(L + lidDustW - lidDustR, lidTop + lidH),
                pt(L, lidTop + lidH),
            ],
            hinge: hinge(pt(L, lidTop), pt(L, lidTop + lidH)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.48, 0.6],
            side: 'inside',
        },
    ];
    return withWindow(panels, 'lid', params.options?.window);
}

export function generateHingedLidTray(params: BoxParams): DielineResult {
    return buildDielineResult(hingedLidTrayPanels(params));
}

/**
 * Counter display box (POS): open tray with a full-height back wall, a low front lip and
 * side walls that slope down from the back to the front.
 */
export function displayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const lip = Math.min(clamp(D * 0.3, 15, 60), D * 0.6);
    const backCorner = Math.min(W * 0.45, D);
    const frontCorner = Math.min(W * 0.45, lip);
    // The back corner flaps must stay under the sloping side wall.
    const backTaper = Math.min(Math.max(backCorner * 0.3, ((D - lip) * backCorner) / W + 1), D * 0.6);
    const frontTaper = Math.min(frontCorner * 0.35, lip * 0.3);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        { id: 'back', name: 'Back', polygon: rect(0, -D, L, D), hinge: hinge(pt(0, 0), pt(L, 0)), parentId: 'base', foldAngle: 90, side: 'outside' },
        {
            id: 'front',
            name: 'Front Lip',
            polygon: rect(0, W, L, lip),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: [pt(0, 0), pt(-D, 0), pt(-lip, W), pt(0, W)],
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: [pt(L, 0), pt(L, W), pt(L + lip, W), pt(L + D, 0)],
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            side: 'outside',
        },
    ];
    const corners: [string, 'back' | 'front', number, number, number, number, number][] = [
        ['back-left', 'back', 0, 0, -D, backCorner, backTaper],
        ['back-right', 'back', L, 0, -D, backCorner, backTaper],
        ['front-left', 'front', 0, W, W + lip, frontCorner, frontTaper],
        ['front-right', 'front', L, W, W + lip, frontCorner, frontTaper],
    ];
    for (const [id, parentId, x, y0, y1, size, taper] of corners) {
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(x, y0), pt(x, y1), x === 0 ? LEFT : RIGHT, size, 0, taper),
            hinge: hinge(pt(x, y0), pt(x, y1)),
            parentId,
            foldAngle: 90,
            side: 'inside',
        });
    }
    return withTrayStages(panels);
}

export function generateDisplay(params: BoxParams): DielineResult {
    return buildDielineResult(displayPanels(params));
}

/**
 * Box insert (platform): a top with a grid of product holes on four legs. It is the tray
 * net turned upside down in the box (see styleOrientation). Option: `holes` grid and shape.
 */
export function insertPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const grid = params.options?.holes ?? { rows: 2, cols: 3, shape: 'round' as const };
    const rows = clamp(Math.round(grid.rows), 1, 12);
    const cols = clamp(Math.round(grid.cols), 1, 12);
    const cellL = L / cols;
    const cellW = W / rows;
    const size = Math.min(cellL, cellW) * 0.65;
    const holes: Pt[][] = [];
    if (size >= 5) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = cellL * (c + 0.5);
                const cy = cellW * (r + 0.5);
                holes.push(grid.shape === 'square' ? roundedRect(cx - size / 2, cy - size / 2, size, size, size * 0.12) : circle(cx, cy, size / 2));
            }
        }
    }
    return withTrayStages(trayPanels(L, W, D)).map((p) => (p.id === 'base' ? { ...p, name: 'Top', holes } : p));
}

export function generateInsert(params: BoxParams): DielineResult {
    return buildDielineResult(insertPanels(params));
}
