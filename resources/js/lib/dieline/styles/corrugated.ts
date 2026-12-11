import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, DOWN, flap, hinge, UP } from './parts';
import { generateSlotted } from './shipping';

/** FEFCO 0201 — Regular Slotted Container (RSC). All flaps half the width; outer flaps meet. */
export function generateRsc(params: BoxParams): DielineResult {
    return generateSlotted(params, 'rsc');
}

/** FEFCO 0203 — Full Overlap Slotted Container. Length-wall flaps run the full width and overlap. */
export function generateFullOverlap(params: BoxParams): DielineResult {
    return generateSlotted(params, 'fol');
}

/** FEFCO 0200 — Half Slotted Container (open top). Bottom flaps only. */
export function generateHalfSlotted(params: BoxParams): DielineResult {
    return generateSlotted(params, 'hsc');
}

/**
 * FEFCO 0410 — Five Panel Folder (`FEFCO_0410_five_panel_folder_box_(FPF).ai`).
 * - Center column: [back][base][front][lid][lid-front (D/2)]
 * - Side flaps on back, base, front (width D), and lid (width D/2) with 1.5mm slot clearances
 */
export function generateFivePanelFolder(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const c = 0;
    const inset = 0;
    const slot = Math.min(1.5, D * 0.08, W * 0.04);
    const halfD = Math.min(D * 0.5, D - 1);
    // Allow the front cover flap to overlap the side cover flaps after their outside stacking offset.
    const cornerOverlap = Math.max(t, slot);
    const lidY0 = W + D;
    const lidH = W + c;
    const lidY1 = lidY0 + lidH;

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        // Back wall + left/right dust flaps
        {
            id: 'back',
            name: 'Back',
            polygon: rect(inset, -D, L - 2 * inset, D),
            hinge: hinge(pt(inset, 0), pt(L - inset, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.42],
            side: 'outside',
        },
        {
            id: 'back-left',
            name: 'Back Flap Left',
            polygon: rect(inset - D, -D, D, D - slot),
            hinge: hinge(pt(inset, -D), pt(inset, -slot)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0, 0.22],
            side: 'inside',
        },
        {
            id: 'back-right',
            name: 'Back Flap Right',
            polygon: rect(L - inset, -D, D, D - slot),
            hinge: hinge(pt(L - inset, -D), pt(L - inset, -slot)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0, 0.22],
            side: 'inside',
        },
        // Base left/right side walls
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, slot, D, W - 2 * slot),
            hinge: hinge(pt(0, slot), pt(0, W - slot)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, slot, D, W - 2 * slot),
            hinge: hinge(pt(L, slot), pt(L, W - slot)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        // Front wall + left/right dust flaps
        {
            id: 'front',
            name: 'Front',
            polygon: rect(inset, W, L - 2 * inset, D),
            hinge: hinge(pt(inset, W), pt(L - inset, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.42],
            side: 'outside',
        },
        {
            id: 'front-left',
            name: 'Front Flap Left',
            polygon: rect(inset - D, W + slot, D, D - 2 * slot),
            hinge: hinge(pt(inset, W + slot), pt(inset, W + D - slot)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0, 0.22],
            side: 'inside',
        },
        {
            id: 'front-right',
            name: 'Front Flap Right',
            polygon: rect(L - inset, W + slot, D, D - 2 * slot),
            hinge: hinge(pt(L - inset, W + slot), pt(L - inset, W + D - slot)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0, 0.22],
            side: 'inside',
        },
        // Lid (top cover) + half-depth flaps. These cover flaps sit outside the tray walls.
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(-c, lidY0, L + 2 * c, lidH),
            hinge: hinge(pt(inset, lidY0), pt(L - inset, lidY0)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.68, 1],
            side: 'outside',
        },
        {
            id: 'lid-left',
            name: 'Lid Flap Left',
            // Run to both lid corners so the closed side cover meets the front overlap panel.
            polygon: rect(-c - halfD, lidY0, halfD, lidH),
            hinge: hinge(pt(-c, lidY0), pt(-c, lidY1)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.6, 0.9],
            stackLayer: -1,
            side: 'outside',
        },
        {
            id: 'lid-right',
            name: 'Lid Flap Right',
            polygon: rect(L + c, lidY0, halfD, lidH),
            hinge: hinge(pt(L + c, lidY0), pt(L + c, lidY1)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.6, 0.9],
            stackLayer: -1,
            side: 'outside',
        },
        {
            id: 'lid-front',
            name: 'Lid Overlap Panel',
            polygon: rect(-cornerOverlap, lidY1, L + 2 * cornerOverlap, halfD),
            hinge: hinge(pt(0, lidY1), pt(L, lidY1)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.6, 0.9],
            stackLayer: -1,
            side: 'outside',
        },
    ];

    return buildDielineResult(panels);
}
