import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, DOWN, flap, hinge, LEFT, RIGHT } from './parts';

/**
 * Envelope: the face (length × width) with two side flaps, a bottom flap and a pointed seal
 * flap, all folded flat over the back. Depth is not used. Option: `window` in the face.
 */
export function envelopePanels(params: BoxParams): Panel[] {
    const { L, W } = dims(params);
    const side = clamp(L * 0.18, 10, 60);
    const sideTaper = Math.min(side * 0.6, W * 0.3);
    const bottom = W * 0.55;
    const bottomTaper = Math.min(L * 0.15, bottom * 0.7);
    const seal = W * 0.4;

    const panels: Panel[] = [
        { id: 'face', name: 'Face', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Flap Left',
            polygon: flap(pt(0, 0), pt(0, W), LEFT, side, sideTaper),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'face',
            foldAngle: 180,
            // Side flaps fold in first, then the bottom flap over them, then the seal flap.
            foldStage: [0, 0.4],
            side: 'inside',
        },
        {
            id: 'side-right',
            name: 'Side Flap Right',
            polygon: flap(pt(L, 0), pt(L, W), RIGHT, side, sideTaper),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0, 0.4],
            side: 'inside',
        },
        {
            id: 'bottom',
            name: 'Bottom Flap',
            polygon: flap(pt(0, W), pt(L, W), DOWN, bottom, bottomTaper),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0.32, 0.7],
            side: 'outside',
        },
        {
            id: 'seal',
            name: 'Seal Flap',
            polygon: [pt(0, 0), pt(L * 0.08, -seal * 0.55), pt(L / 2, -seal), pt(L * 0.92, -seal * 0.55), pt(L, 0)],
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'face',
            foldAngle: 180,
            foldStage: [0.62, 1],
            side: 'outside',
        },
    ];
    return withWindow(panels, 'face', params.options?.window);
}

export function generateEnvelope(params: BoxParams): DielineResult {
    return buildDielineResult(envelopePanels(params));
}

/**
 * Presentation folder: two covers (length × width each) on a spine crease, with a pocket on
 * each inside cover glued along its outer edge. Depth is the pocket height (at most 60 % of
 * the cover).
 *
 *    [front cover][back cover]
 *  [g][ pocket  ]  [ pocket ][g]
 */
export function folderPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const pocket = Math.min(D, W * 0.6);
    const gap = 3; // clearance at the spine so the pockets do not catch when the folder closes
    const glue = clamp(pocket * 0.12, 8, 15);
    const glueTaper = Math.min(glue * 0.5, pocket * 0.2);

    return [
        { id: 'front-cover', name: 'Front Cover', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back-cover',
            name: 'Back Cover',
            polygon: rect(L, 0, L, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'front-cover',
            foldAngle: 180,
            // The covers close only once both pockets are folded and glued at the factory.
            foldStage: [0.5, 1],
            side: 'outside',
        },
        {
            id: 'pocket-left',
            name: 'Pocket Left',
            polygon: [pt(0, W), pt(0, W + pocket), pt(L * 0.4, W + pocket), pt(L - gap, W + pocket * 0.75), pt(L - gap, W)],
            hinge: hinge(pt(0, W), pt(L - gap, W)),
            parentId: 'front-cover',
            foldAngle: 180,
            foldStage: [0.16, 0.46],
            side: 'inside',
        },
        {
            id: 'pocket-right',
            name: 'Pocket Right',
            polygon: [pt(L + gap, W), pt(L + gap, W + pocket * 0.75), pt(L * 1.6, W + pocket), pt(2 * L, W + pocket), pt(2 * L, W)],
            hinge: hinge(pt(L + gap, W), pt(2 * L, W)),
            parentId: 'back-cover',
            foldAngle: 180,
            foldStage: [0.16, 0.46],
            side: 'inside',
        },
        {
            id: 'glue-left',
            name: 'Pocket Glue Tab Left',
            polygon: flap(pt(0, W), pt(0, W + pocket), LEFT, glue, glueTaper),
            hinge: hinge(pt(0, W), pt(0, W + pocket)),
            parentId: 'pocket-left',
            foldAngle: 180,
            // Factory: the glue tab turns in onto the pocket first, so it ends up between pocket and cover.
            foldStage: [0, 0.2],
            side: 'inside',
        },
        {
            id: 'glue-right',
            name: 'Pocket Glue Tab Right',
            polygon: flap(pt(2 * L, W), pt(2 * L, W + pocket), RIGHT, glue, glueTaper),
            hinge: hinge(pt(2 * L, W), pt(2 * L, W + pocket)),
            parentId: 'pocket-right',
            foldAngle: 180,
            foldStage: [0, 0.2],
            side: 'inside',
        },
    ];
}

export function generateFolder(params: BoxParams): DielineResult {
    return buildDielineResult(folderPanels(params));
}
