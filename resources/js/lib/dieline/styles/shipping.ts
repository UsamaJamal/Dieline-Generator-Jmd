import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, DOWN, flap, hinge, LEFT, UP } from './parts';

/**
 * Corrugated shipping box. Four walls in a row with a glued manufacturer's joint, and flaps
 * top and bottom separated by slots:
 *   - 'rsc' (FEFCO 0201, regular slotted): every flap is half the width, so the long flaps meet in the middle
 *   - 'hsc' (FEFCO 0200, half slotted): no top flaps (open top, for a separate lid)
 *   - 'fol' (FEFCO 0203, full overlap): the long flaps are the full width and overlap completely
 *
 *            [flap][ flap ][flap][ flap ]
 *    [glue]  [back][side 1][front][side 2]
 *            [flap][ flap ][flap][ flap ]
 */
export function rscPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const kind = params.options?.flaps ?? 'rsc';
    const glue = clamp(W * 0.3, 25, 40);
    const glueTaper = Math.min(glue * 0.4, D / 4);
    const gap = Math.max(2 * t, 3) / 2; // half a slot on each side of a flap

    const walls: { id: string; name: string; x: number; w: number; long: boolean }[] = [
        { id: 'back', name: 'Back', x: 0, w: L, long: true },
        { id: 'side-1', name: 'Side 1', x: L, w: W, long: false },
        { id: 'front', name: 'Front', x: L + W, w: L, long: true },
        { id: 'side-2', name: 'Side 2', x: 2 * L + W, w: W, long: false },
    ];

    const panels: Panel[] = walls.map((wall, i) =>
        i === 0
            ? { id: wall.id, name: wall.name, polygon: rect(wall.x, 0, wall.w, D), foldAngle: 0, side: 'outside' }
            : {
                  id: wall.id,
                  name: wall.name,
                  polygon: rect(wall.x, 0, wall.w, D),
                  hinge: hinge(pt(wall.x, 0), pt(wall.x, D)),
                  parentId: walls[i - 1].id,
                  foldAngle: 90,
                  side: 'outside',
              },
    );
    panels.push({
        id: 'glue',
        name: 'Glue Joint',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });

    // Inner (side) flaps first in the list: they fold in before the outer (long) flaps.
    const ordered = [...walls.filter((w) => !w.long), ...walls.filter((w) => w.long)];
    for (const end of ['top', 'bottom'] as const) {
        if (end === 'top' && kind === 'hsc') continue;
        const y = end === 'top' ? 0 : D;
        const out = end === 'top' ? UP : DOWN;
        for (const wall of ordered) {
            const height = wall.long && kind === 'fol' ? W : W / 2;
            const x0 = wall.x + gap;
            const x1 = wall.x + wall.w - gap;
            const y1 = y + out.y * height;
            panels.push({
                id: `${end}-${wall.id}`,
                name: `${end === 'top' ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                polygon: [pt(x0, y), pt(x0, y1), pt(x1, y1), pt(x1, y)],
                hinge: hinge(pt(x0, y), pt(x1, y)),
                parentId: wall.id,
                foldAngle: 90,
                side: wall.long ? 'outside' : 'inside',
            });
        }
    }
    return panels;
}

export function generateRsc(params: BoxParams): DielineResult {
    return buildDielineResult(rscPanels(params));
}
