import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, withWindow } from './options';
import { clamp, dims, flap, hinge, LEFT } from './parts';

/**
 * Fold order (global progress): the hems are turned in while the sheet is flat, the tube is
 * formed and glued, then the bottom closes gussets first, front flap next, back flap last.
 */
const BOTTOM_STAGES: Record<string, [number, number]> = {
    'side-1': [0.55, 0.72],
    'side-2': [0.55, 0.72],
    front: [0.72, 0.88],
    back: [0.84, 1],
};

/**
 * Paper shopping bag (SOS bottom): front, back and two gussets in a row with a glue strip,
 * a turned-in top hem with rope holes, and a bottom made of four flaps. The gussets fold in
 * along their centre crease when the bag is flat; the diagonal creases shape the bottom.
 * Length = front width, width = gusset (bag depth), depth = bag height.
 *
 *            [ hem ][hem ][ hem ][hem ]
 *    [glue]  [back ][gus.][front][gus.]
 *            [ flap][flap][ flap][flap]
 */
export function bagPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const glue = clamp(W * 0.2, 12, 20);
    const glueTaper = Math.min(glue * 0.5, D / 6);
    const hem = clamp(D * 0.12, 25, 50);
    const overlap = clamp(W * 0.15, 10, 25);
    const holeR = 3;
    const holeDx = Math.min(L * 0.2, 50);

    const walls: { id: string; name: string; x: number; w: number; gusset: boolean }[] = [
        { id: 'back', name: 'Back', x: 0, w: L, gusset: false },
        { id: 'side-1', name: 'Gusset 1', x: L, w: W, gusset: true },
        { id: 'front', name: 'Front', x: L + W, w: L, gusset: false },
        { id: 'side-2', name: 'Gusset 2', x: 2 * L + W, w: W, gusset: true },
    ];

    const panels: Panel[] = [];
    walls.forEach((wall, i) => {
        const { x, w } = wall;
        const xm = x + w / 2;
        const ropeHoles = wall.gusset ? [] : [circle(xm - holeDx, hem / 2, holeR, 16), circle(xm + holeDx, hem / 2, holeR, 16)];
        panels.push({
            id: wall.id,
            name: wall.name,
            polygon: rect(x, 0, w, D),
            ...(i === 0 ? {} : { hinge: hinge(pt(x, 0), pt(x, D)), parentId: walls[i - 1].id }),
            foldAngle: i === 0 ? 0 : 90,
            // The tube is formed once the hems are turned in.
            ...(i === 0 ? {} : { foldStage: [0.2, 0.55] as [number, number] }),
            side: 'outside',
            ...(ropeHoles.length ? { holes: ropeHoles } : {}),
            ...(wall.gusset ? { creases: [{ a: pt(xm, 0), b: pt(xm, D) }] } : {}),
        });
        // Top hem, turned in; the rope holes go through both layers.
        panels.push({
            id: `hem-${wall.id}`,
            name: `Top Hem ${wall.name}`,
            polygon: rect(x, -hem, w, hem),
            hinge: hinge(pt(x, 0), pt(x + w, 0)),
            parentId: wall.id,
            foldAngle: 180,
            // Turned in at the factory while the sheet is still flat.
            foldStage: [0, 0.22],
            side: 'inside',
            ...(ropeHoles.length ? { holes: [circle(xm - holeDx, -hem / 2, holeR, 16), circle(xm + holeDx, -hem / 2, holeR, 16)] } : {}),
            ...(wall.gusset ? { creases: [{ a: pt(xm, -hem), b: pt(xm, 0) }] } : {}),
        });
        // Bottom flaps: front and back overlap past the middle; gusset flaps carry the 45° creases.
        const height = wall.gusset ? W / 2 : W / 2 + overlap;
        panels.push({
            id: `bottom-${wall.id}`,
            name: `Bottom Flap ${wall.name}`,
            polygon: rect(x, D, w, height),
            hinge: hinge(pt(x, D), pt(x + w, D)),
            parentId: wall.id,
            foldAngle: 90,
            // The bottom closes in a fixed order: the gusset flaps first, then the front flap, then
            // the back flap over it.
            foldStage: BOTTOM_STAGES[wall.id],
            side: wall.gusset ? 'inside' : 'outside',
            ...(wall.gusset
                ? {
                      creases: [
                          { a: pt(x, D), b: pt(xm, D + W / 2) },
                          { a: pt(x + w, D), b: pt(xm, D + W / 2) },
                      ],
                  }
                : {}),
        });
    });

    panels.push({
        id: 'glue',
        name: 'Glue Strip',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'back',
        foldAngle: 90,
        // Stands up before the last gusset closes onto it.
        foldStage: [0.2, 0.48],
        side: 'inside',
    });
    return withWindow(panels, 'front', params.options?.window);
}

export function generateBag(params: BoxParams): DielineResult {
    return buildDielineResult(bagPanels(params));
}
