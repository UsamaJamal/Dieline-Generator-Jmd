import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, roundedRect, withWindow } from './options';
import { chamferFlap, clamp, dims, DOWN, flap, hinge, LEFT, RIGHT, UP } from './parts';
import { trayPanels, withTrayStages } from './trays';

/**
 * Self-locking tray (FEFCO 0422 family, glue free). The front and back walls are double: the
 * inner wall folds down inside the outer one, trapping the side walls' corner flaps, and its
 * two lock tabs push into slots in the base. Origin at the base's top-left:
 *
 *               [ inner back ]
 *         [cf]  [ back wall  ]  [cf]
 *   [left]      [    base    ]      [right]
 *         [cf]  [ front wall ]  [cf]
 *               [ inner front]
 */
export function selfLockTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const tabH = Math.max(2 * t, 3);
    const tabW = clamp(L * 0.12, 8, 30);
    const tabChamfer = tabH * 0.4;
    const inner = D - tabH;
    const corner = Math.min(L * 0.4, D * 2);
    const cornerTaper = Math.min(corner * 0.3, D * 0.3);
    const slotH = Math.max(2 * t, 2);
    const tabXs = [L * 0.25 - tabW / 2, L * 0.75 - tabW / 2];

    // Inner wall hinged on the outer wall's rim at y = rim, growing away from the base (dir -1 = up).
    const innerWall = (id: 'back' | 'front', rim: number, dir: 1 | -1): Panel => {
        const free = rim + dir * inner;
        const tip = free + dir * tabH;
        const tabs = tabXs.flatMap((x) => [pt(x, free), pt(x + tabChamfer, tip), pt(x + tabW - tabChamfer, tip), pt(x + tabW, free)]);
        const polygon: Pt[] = [pt(t, rim), pt(t, free), ...tabs, pt(L - t, free), pt(L - t, rim)];
        return {
            id: `inner-${id}`,
            name: `Inner ${id === 'back' ? 'Back' : 'Front'} Wall`,
            polygon,
            hinge: hinge(pt(t, rim), pt(L - t, rim)),
            parentId: id,
            foldAngle: 180,
            // One inner wall at a time: swinging over together they would meet above the base.
            foldStage: id === 'back' ? [0.62, 0.81] : [0.81, 1],
            side: 'inside',
        };
    };

    // Erecting order: the side walls rise with their corner flaps folded in square, then the outer
    // end walls rise outside those flaps, and last the inner end walls fold down over them.

    // The lock tabs land on the base just inside the long edges.
    const slots = tabXs.flatMap((x) => [rect(x - 0.5, t, tabW + 1, slotH), rect(x - 0.5, W - t - slotH, tabW + 1, slotH)]);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', holes: slots },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        innerWall('back', -D, -1),
        innerWall('front', W + D, 1),
    ];

    // Corner flaps on the side walls' ends: tapered at the rim end, they fold in along the long walls.
    const corners: [string, 'left' | 'right', number, number, Pt][] = [
        ['left-back', 'left', 0, -D, UP],
        ['left-front', 'left', 0, -D, DOWN],
        ['right-back', 'right', L, L + D, UP],
        ['right-front', 'right', L, L + D, DOWN],
    ];
    for (const [id, parentId, xBase, xRim, out] of corners) {
        const y = out === UP ? 0 : W;
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(xBase, y), pt(xRim, y), out, corner, 0, cornerTaper),
            hinge: hinge(pt(xBase, y), pt(xRim, y)),
            parentId,
            foldAngle: 90,
            foldStage: [0.18, 0.42],
            side: 'inside',
        });
    }
    return panels;
}

export function generateSelfLockTray(params: BoxParams): DielineResult {
    return buildDielineResult(selfLockTrayPanels(params));
}

/**
 * Tuck top tray (cake box, pizza / bakery box): a tray with a lid hinged on the back wall.
 * The lid's front flap tucks down inside the front wall and its side dust flaps drop inside
 * the side walls. Option: `window` in the lid.
 */
export function hingedLidTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const lidTop = -D - W;
    const front = Math.min(clamp(D * 0.6, 12, 50), D - 2);
    const dust = D * 0.75;
    const dustTaper = Math.min(dust * 0.5, W * 0.25);

    // The tray is erected first. With the lid still standing open its dust flaps are creased square
    // (they then stay in the side walls' planes as it swings), and the lid closes with its front
    // tuck following it in behind the front wall.
    const panels: Panel[] = [
        ...withTrayStages(trayPanels(L, W, D), 0.5),
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(0, lidTop, L, W),
            hinge: hinge(pt(0, -D), pt(L, -D)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.6, 1],
            side: 'outside',
        },
        {
            id: 'lid-front',
            name: 'Lid Front Tuck',
            polygon: chamferFlap(pt(0, lidTop), pt(L, lidTop), UP, front, front * 0.35),
            hinge: hinge(pt(0, lidTop), pt(L, lidTop)),
            parentId: 'lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
        {
            id: 'lid-dust-left',
            name: 'Lid Dust Flap Left',
            polygon: flap(pt(0, lidTop), pt(0, -D), LEFT, dust, dustTaper),
            hinge: hinge(pt(0, lidTop), pt(0, -D)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.48, 0.6],
            side: 'inside',
        },
        {
            id: 'lid-dust-right',
            name: 'Lid Dust Flap Right',
            polygon: flap(pt(L, lidTop), pt(L, -D), RIGHT, dust, dustTaper),
            hinge: hinge(pt(L, lidTop), pt(L, -D)),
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
