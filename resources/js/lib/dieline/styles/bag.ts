import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, withWindow } from './options';
import { dims, hinge } from './parts';

/**
 * Paper shopping bag laid out like Pacdora's: front, gusset, back, gusset and a glue strip in a
 * row; a top hem turned in, with two rope holes through hem and wall on front and back; and a
 * bottom of four flaps in one piece with the walls (no cuts), shaped by 45° creases. Length =
 * front width, width = gusset (bag depth), depth = bag height. On the reference (220 × 80 × 280):
 * hem 40, bottom flaps 60, glue 20, the front 0.3 narrower than the back.
 *
 *    [ hem ][hem ][ hem ][hem ][g]
 *    [front][gus.][ back][gus.][l]
 *    [ flap][flap][ flap][flap][e]
 *
 * The bottom folds like Pacdora's folding video, every corner staying on its creases: with the
 * front and back flaps hanging, each 45° corner swings out round its wall's corner crease and
 * wraps onto the outside of the gusset flap beside it (all four together, the back's over the front's);
 * the gusset flaps then go in square, carrying the corners; then the front flap folds in and the
 * back flap over it, each meeting its corners again along their 45° creases.
 */

/** Top hem (mm), at most a quarter of the bag height. */
const HEM = 40;
/** Bottom flaps reach three quarters of the gusset: front and back overlap past the middle. */
const BOTTOM_REACH = 0.75;
/** Glue strip (mm), at most a third of the gusset, its ends tapered. */
const GLUE = 20;
const GLUE_TAPER = 3.5;
/** The front is this much narrower than the back, for the glued seam. */
const FRONT_TRIM = 0.3;
/** Rope holes, a quarter of the length in from each side: through the hem and the wall. */
const HOLE_R_HEM = 3;
const HOLE_R_WALL = 2.5;

/**
 * Timed like Pacdora's assembly video: the hems turned in on the flat sheet; the tube formed one
 * side at a time (the glue strip's gusset, the other gusset, then the front round onto the glue);
 * all four bottom corners wrapped onto the gussets together (the front's a touch ahead, so the
 * back's lie over them); the gussets in; the front flap, then the back flap over it.
 */
export const BAG_STAGES = {
    hem: [0, 0.17],
    gusset2: [0.22, 0.35],
    glue: [0.22, 0.35],
    gusset1: [0.35, 0.44],
    front: [0.39, 0.52],
    frontCorners: [0.555, 0.605],
    backCorners: [0.565, 0.615],
    sides: [0.62, 0.71],
    bottomFront: [0.76, 0.87],
    bottomBack: [0.91, 1],
} as const satisfies Record<string, [number, number]>;

/**
 * Layers of the closed bag (0 = outermost; a panel folded over lies with its inside face out, so
 * its layer is negative). Top: wall, hem, glue strip, glue hem. Bottom, from outside: the back
 * flap, the back's corners, the front flap, the glue foot glued inside it, the glue foot's corner
 * and the front's corners, and the gusset flaps innermost. The corners wrap onto the gussets'
 * outside, so the gussets take their layer from the start.
 */
const LAYER = {
    hem: -1,
    glue: 2,
    glueHem: -3,
    back: 0,
    backCorner: -1,
    front: 2,
    glueFoot: 3,
    glueCorner: -4,
    frontCorner: -5,
    gusset: 6,
} as const;
/** The corners take their layer as they start turning; the glue foot and the gussets at once. */
const CORNER_FADE: [number, number] = [0, 0.15];
const ALWAYS: [number, number] = [-1, 0];
/**
 * A corner hangs in its wall's plane; the gusset flap stands square to it, inward. The corner
 * swings out the other way round, three quarters of a turn, to lie on the gusset flap's outside.
 */
const CORNER_WRAP = -270;

export function bagPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const hem = Math.min(HEM, D / 4);
    const reach = BOTTOM_REACH * W;
    const glue = Math.min(GLUE, W / 3);
    const front = L - FRONT_TRIM;
    const seg = (a: Pt, b: Pt) => ({ a, b });
    const vertical = (x: number, y0: number, y1: number) => seg(pt(x, y0), pt(x, y1));
    const holes = (x: number, y: number, r: number) => [circle(x + L / 4, y, r, 24), circle(x + (3 * L) / 4, y, r, 24)];

    // Back is the root; a gusset folds off each side, the front off the first, the glue off the second.
    const walls = [
        { id: 'front', name: 'Front', x: 0, w: front, parent: 'side-1', hingeX: front, stage: BAG_STAGES.front },
        { id: 'side-1', name: 'Gusset 1', x: front, w: W, parent: 'back', hingeX: front + W, stage: BAG_STAGES.gusset1 },
        { id: 'back', name: 'Back', x: front + W, w: L },
        { id: 'side-2', name: 'Gusset 2', x: front + W + L, w: W, parent: 'back', hingeX: front + W + L, stage: BAG_STAGES.gusset2 },
    ];
    const g = front + 2 * W + L;
    const gEnd = g + glue;

    const panels: Panel[] = [];
    for (const wall of walls) {
        const { x, w } = wall;
        const xm = x + w / 2;
        const gusset = wall.id.startsWith('side');
        panels.push({
            id: wall.id,
            name: wall.name,
            polygon: rect(x, 0, w, D),
            ...(wall.parent ? { hinge: vertical(wall.hingeX, 0, D), parentId: wall.parent, foldAngle: 90, foldStage: wall.stage } : { foldAngle: 0 }),
            side: 'outside',
            ...(gusset
                ? {
                      // Middle crease, and the V the gusset tucks in along when the bag is folded flat.
                      creases: [vertical(xm, 0, D), seg(pt(x, D), pt(xm, D - W / 2)), seg(pt(xm, D - W / 2), pt(x + w, D))],
                  }
                : { holes: holes(x, hem / 2, HOLE_R_WALL) }),
            // Flat, the bottom lies folded up onto the back where the gussets' Vs meet.
            ...(wall.id === 'back' ? { creases: [seg(pt(x - W / 2, D - W / 2), pt(x + w + W / 2, D - W / 2))] } : {}),
        });
        panels.push({
            id: `hem-${wall.id}`,
            name: `Top Hem ${wall.name}`,
            polygon: rect(x, -hem, w, hem),
            hinge: hinge(pt(x, 0), pt(x + w, 0)),
            parentId: wall.id,
            foldAngle: 180,
            foldStage: BAG_STAGES.hem,
            stackLayer: LAYER.hem,
            side: 'inside',
            // The hems are one strip: creased where the walls meet.
            creases: [vertical(x + w, -hem, 0), ...(gusset ? [vertical(xm, -hem, 0)] : [])],
            ...(gusset ? {} : { holes: holes(x, -hem / 2, HOLE_R_HEM) }),
        });

        const flapId = `bottom-${wall.id}`;
        if (gusset) {
            // Two halves on the middle crease, coming in together.
            const frontFirst = wall.id === 'side-1';
            for (const [half, x0, x1] of [
                [frontFirst ? 'front' : 'back', x, xm],
                [frontFirst ? 'back' : 'front', xm, x + w],
            ] as const) {
                panels.push({
                    id: `${flapId}-${half}`,
                    name: `Bottom Flap ${wall.name} (${half})`,
                    polygon: rect(x0, D, x1 - x0, reach),
                    hinge: hinge(pt(x0, D), pt(x1, D)),
                    parentId: wall.id,
                    foldAngle: 90,
                    foldStage: BAG_STAGES.sides,
                    stackLayer: LAYER.gusset,
                    stackFade: ALWAYS,
                    side: 'inside',
                    // The middle crease; the creases at the wall corners are the corners' hinges.
                    ...(x0 === x ? { creases: [vertical(xm, D, D + reach)] } : {}),
                });
            }
            continue;
        }

        const isFront = wall.id === 'front';
        const stage = isFront ? BAG_STAGES.bottomFront : BAG_STAGES.bottomBack;
        panels.push({
            id: flapId,
            name: `Bottom Flap ${wall.name}`,
            polygon: [pt(x, D), pt(x + w, D), pt(x + w - reach, D + reach), pt(x + reach, D + reach)],
            hinge: hinge(pt(x, D), pt(x + w, D)),
            parentId: wall.id,
            foldAngle: 90,
            foldStage: stage,
            stackLayer: isFront ? LAYER.front : LAYER.back,
            side: 'outside',
        });
        // Each corner turns on its wall's corner crease with the gusset flap beside it, joined to
        // the flap by its 45° crease. The front's free edge has no crease: its corner turns about
        // the glued seam's corner, where the front, FRONT_TRIM short, would reach the gusset.
        const gussetBeside = isFront
            ? { left: 'bottom-side-2-front', right: 'bottom-side-1-front' }
            : { left: 'bottom-side-1-back', right: 'bottom-side-2-back' };
        for (const [end, cx, dir] of [
            ['left', x, 1],
            ['right', x + w, -1],
        ] as const) {
            panels.push({
                id: `${flapId}-${end}`,
                name: `Bottom Corner ${wall.name} ${end}`,
                polygon: [pt(cx, D), pt(cx + dir * reach, D + reach), pt(cx, D + reach)],
                ...(cx === 0
                    ? { hinge: hinge(pt(-FRONT_TRIM, D), pt(-FRONT_TRIM, D + reach)), hingeKind: 'glued' as const }
                    : { hinge: hinge(pt(cx, D), pt(cx, D + reach)) }),
                parentId: wall.id,
                rideOn: gussetBeside[end],
                creases: [seg(pt(cx, D), pt(cx + dir * reach, D + reach))],
                foldAngle: CORNER_WRAP,
                foldStage: isFront ? BAG_STAGES.frontCorners : BAG_STAGES.backCorners,
                stackLayer: isFront ? LAYER.frontCorner : LAYER.backCorner,
                stackFade: CORNER_FADE,
                side: 'outside',
            });
        }
    }

    // Glue strip on the second gusset, glued inside the front's free edge. Its hem turns in with
    // the others; its foot closes with the front flap; the foot's corner, glued to the front's
    // corner, wraps with it onto the gusset flap it is joined to.
    const taper = Math.min(GLUE_TAPER, glue / 2);
    panels.push(
        {
            id: 'glue',
            name: 'Glue Strip',
            polygon: rect(g, 0, glue, D),
            hinge: vertical(g, 0, D),
            parentId: 'side-2',
            foldAngle: 90,
            foldStage: BAG_STAGES.glue,
            stackLayer: LAYER.glue,
            side: 'inside',
        },
        {
            id: 'hem-glue',
            name: 'Glue Strip Hem',
            polygon: [pt(g, -hem), pt(gEnd, -hem + taper), pt(gEnd, 0), pt(g, 0)],
            hinge: hinge(pt(g, 0), pt(gEnd, 0)),
            parentId: 'glue',
            foldAngle: 180,
            foldStage: BAG_STAGES.hem,
            stackLayer: LAYER.glueHem,
            side: 'inside',
        },
        {
            id: 'bottom-glue',
            name: 'Glue Strip Foot',
            polygon: [pt(g, D), pt(gEnd, D), pt(gEnd, D + glue)],
            hinge: hinge(pt(g, D), pt(gEnd, D)),
            parentId: 'glue',
            foldAngle: 90,
            foldStage: BAG_STAGES.bottomFront,
            stackLayer: LAYER.glueFoot,
            // Coplanar with the front flap all the way: in its layer from the start.
            stackFade: ALWAYS,
            side: 'inside',
        },
        {
            id: 'bottom-glue-corner',
            name: 'Glue Strip Foot Corner',
            polygon: [pt(g, D), pt(gEnd, D + glue), pt(gEnd, D + reach - taper), pt(g, D + reach)],
            hinge: hinge(pt(g, D), pt(g, D + reach)),
            parentId: 'glue',
            rideOn: 'bottom-side-2-front',
            creases: [seg(pt(g, D), pt(gEnd, D + glue))],
            foldAngle: CORNER_WRAP,
            foldStage: BAG_STAGES.frontCorners,
            stackLayer: LAYER.glueCorner,
            stackFade: CORNER_FADE,
            side: 'inside',
        },
    );
    return withWindow(panels, 'front', params.options?.window);
}

export function generateBag(params: BoxParams): DielineResult {
    return buildDielineResult(bagPanels(params));
}
