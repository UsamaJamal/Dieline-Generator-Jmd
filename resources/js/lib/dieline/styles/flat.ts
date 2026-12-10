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
 * Presentation folder laid out like Pacdora's (presentation folder 9 × 12 in): two covers
 * (length × width each) on a spine crease, with a pocket below each cover that folds up onto its
 * inside. A folder is sized by its covers only (length × width, no height, lib/dieline/size.ts):
 * the pocket is 102 mm tall like Pacdora's, at most 60 % of the cover. The pocket's edge at the spine
 * runs up at 15° and stops 0.42 mm short of the spine; its outer top corner is nicked 0.42 mm at
 * 45°. A glue flap on each cover's outer edge, as tall as the pocket and 30 mm wide (tapered 15°),
 * turns in first and the pocket is glued down over it.
 *
 *  [g][front cover][back cover][g]
 *     [  pocket  ]  [  pocket  ]
 */
const FOLDER = { pocket: 102, glue: 30, angle: 15, spineGap: 0.42, nick: 0.42, foot: 0.31 } as const;

/**
 * The folder's 3D, all on one stage so the boards can move in step. Like Pacdora's animation:
 * over the slider the side glue flaps turn in onto the covers first (to 0.3), then the pockets fold
 * up over them (0.3–0.5) and are glued down, then the back cover closes (from 0.55). `at` is in
 * the stage's own (smoothed) progress, so these are those points mapped.
 *
 * The preview draws each board as a slab lifted by its layer (lib/three/layers.ts), and a board
 * turned over relative to the front cover counts its layers the other way. Open, the boards stack
 * on each cover: cover, glue flap, pocket. Closed, from the front cover up: front cover, its flap
 * and pocket, the back cover's pocket and flap, the back cover. The back cover's side has turned
 * over to get there, so over the last of the close its three boards move to their closed layers
 * together, keeping their places against each other.
 */
const smooth = (t: number) => t * t * (3 - 2 * t);
const FOLDER_3D = {
    glue: smooth(0.3),
    pocket: [smooth(0.3), smooth(0.5)] as [number, number],
    close: smooth(0.55),
    settle: [smooth(0.9), 1] as [number, number],
};
const curve = (...points: [number, number][]) => points.map(([at, angle]) => ({ at, angle }));

export function folderPanels(params: BoxParams): Panel[] {
    const { L, W } = dims(params);
    const F = FOLDER;
    const S = FOLDER_3D;
    const pocket = Math.min(F.pocket, W * 0.6);
    const tan = Math.tan((F.angle * Math.PI) / 180);
    const glue = Math.min(F.glue, L * 0.2);
    const glueTaper = glue * tan;
    // The left pocket; the right one is its mirror across the spine.
    const left = [pt(0, W), pt(F.nick, W + F.nick), pt(F.foot, W + pocket), pt(L - F.spineGap - pocket * tan, W + pocket), pt(L - F.spineGap, W)];
    const mirror = (q: { x: number; y: number }) => pt(2 * L - q.x, q.y);
    const stage: [number, number] = [0, 1];
    const glueFold = { foldAngle: 180, foldStage: stage, foldCurve: curve([0, 0], [S.glue, 180], [1, 180]) };
    const pocketFold = { foldAngle: 180, foldStage: stage, foldCurve: curve([0, 0], [S.pocket[0], 0], [S.pocket[1], 180], [1, 180]) };
    // Layers (see FOLDER_3D): the back cover's side starts open and ends closed.
    const settle = { stackFade: S.settle };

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
            foldStage: stage,
            foldCurve: curve([0, 0], [S.close, 0], [1, 180]),
            stackLayer: -4,
            ...settle,
            side: 'outside',
        },
        {
            id: 'pocket-left',
            name: 'Pocket Left',
            polygon: left,
            hinge: hinge(pt(0, W), pt(L - F.spineGap, W)),
            parentId: 'front-cover',
            // Factory: the pocket folds up over the turned-in glue flap and is glued to it.
            ...pocketFold,
            stackLayer: -1,
            stackFade: [S.pocket[1] - 0.05, S.pocket[1]],
            side: 'inside',
        },
        {
            id: 'pocket-right',
            name: 'Pocket Right',
            polygon: [...left].reverse().map(mirror),
            hinge: hinge(pt(L + F.spineGap, W), pt(2 * L, W)),
            parentId: 'back-cover',
            ...pocketFold,
            stackLayerFrom: -1,
            stackLayer: 3,
            ...settle,
            side: 'inside',
        },
        {
            id: 'glue-left',
            name: 'Pocket Glue Flap Left',
            polygon: [pt(0, W - pocket), pt(-glue, W - pocket + glueTaper), pt(-glue, W - glueTaper), pt(0, W)],
            hinge: hinge(pt(0, W - pocket), pt(0, W)),
            parentId: 'front-cover',
            // Factory: the flap turns in onto the cover first.
            ...glueFold,
            stackLayer: 0,
            side: 'inside',
        },
        {
            id: 'glue-right',
            name: 'Pocket Glue Flap Right',
            polygon: [pt(2 * L, W), pt(2 * L + glue, W - glueTaper), pt(2 * L + glue, W - pocket + glueTaper), pt(2 * L, W - pocket)],
            hinge: hinge(pt(2 * L, W), pt(2 * L, W - pocket)),
            parentId: 'back-cover',
            ...glueFold,
            stackLayer: 4,
            ...settle,
            side: 'inside',
        },
    ];
}

export function generateFolder(params: BoxParams): DielineResult {
    return buildDielineResult(folderPanels(params));
}
