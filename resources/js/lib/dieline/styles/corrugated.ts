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
 * FEFCO 0410 — Five Panel Folder. A one-piece blank that wraps the width×height
 * cross-section with a fifth panel glued down, closed by double-thickness end flaps.
 * Good for long, narrow products. Origin at the bottom panel's top-left:
 *
 *     [ends] [bottom][side][ top ][side][5th] [ends]
 */
export function generateFivePanelFolder(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const end = clamp(D, 10, W); // end-flap reach
    const endTaper = Math.min(end * 0.25, D * 0.3);
    const fifth = W; // the wrap-over fifth panel equals the bottom width

    // Panels run along x; each is L long (the product length).
    const cols: [string, string, number, number][] = [
        ['bottom', 'Bottom', 0, W],
        ['side-1', 'Side 1', W, D],
        ['top', 'Top', W + D, W],
        ['side-2', 'Side 2', 2 * W + D, D],
        ['fifth', 'Glue Panel', 2 * W + 2 * D, fifth],
    ];

    const panels: Panel[] = [];
    let parent = '';
    for (const [id, name, x, w] of cols) {
        panels.push({
            id,
            name,
            polygon: rect(x, 0, w, L),
            ...(parent ? { hinge: hinge(pt(x, 0), pt(x, L)), parentId: parent } : {}),
            foldAngle: parent ? (id === 'fifth' ? 90 : 90) : 0,
            side: 'outside',
        });
        parent = id;
    }

    // End flaps on the two side walls, top (y=0) and bottom (y=L of the blank).
    for (const [id, x, w] of [
        ['side-1', W, D],
        ['side-2', 2 * W + D, D],
    ] as const) {
        panels.push(
            {
                id: `end-top-${id}`,
                name: `End Flap ${id} top`,
                polygon: flap(pt(x, 0), pt(x + w, 0), UP, end, endTaper),
                hinge: hinge(pt(x, 0), pt(x + w, 0)),
                parentId: id,
                foldAngle: 90,
                side: 'inside',
            },
            {
                id: `end-bottom-${id}`,
                name: `End Flap ${id} bottom`,
                polygon: flap(pt(x, L), pt(x + w, L), DOWN, end, endTaper),
                hinge: hinge(pt(x, L), pt(x + w, L)),
                parentId: id,
                foldAngle: 90,
                side: 'inside',
            },
        );
    }

    return buildDielineResult(panels);
}
