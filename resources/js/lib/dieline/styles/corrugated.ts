import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, DOWN, flap, hinge, LEFT, UP } from './parts';

/**
 * FEFCO slotted-container family (corrugated shippers). These are public industry
 * standards (FEFCO/ESBO box styles), generated parametrically from the box's inside
 * length (L), width (W) and height/depth (D).
 *
 * The body is one blank wrapped into a tube of four walls — back, side, front, side —
 * with a manufacturer's joint (glue tab) on the back panel. Flaps hinge off the top
 * and bottom of every wall; a cut slot separates neighbouring flaps.
 *
 *     [top flaps .......................]
 *     [glue] [ back ][side][ front ][side]
 *     [bottom flaps ....................]
 */

type SlottedOptions = {
    /** Flap depth on the length walls (back/front), in mm. */
    lengthFlap: number;
    /** Flap depth on the width walls (sides), in mm. */
    widthFlap: number;
    /** Draw top flaps? (false = open-top half-slotted container). */
    topFlaps: boolean;
};

/** A flap inset by `gap` on each side so a cut slot sits between neighbouring flaps. */
function slotFlap(x0: number, w: number, y: number, dir: 'up' | 'down', h: number, gap: number): Pt[] {
    const g = Math.min(gap, w / 2 - 0.5);
    const sign = dir === 'up' ? -1 : 1;
    return [pt(x0 + g, y), pt(x0 + g, y + sign * h), pt(x0 + w - g, y + sign * h), pt(x0 + w - g, y)];
}

function slottedPanels(params: BoxParams, opts: SlottedOptions): Panel[] {
    const { L, W, D, t } = dims(params);
    const glue = clamp(Math.min(W, D) * 0.4, 25, 40);
    const glueTaper = Math.min(glue * 0.5, D / 4);
    const gap = clamp(t * 1.5, 1.5, 5);

    // Wall widths along x: back(L), side1(W), front(L), side2(W).
    const walls: [string, string, number, number][] = [
        ['back', 'Back', 0, L],
        ['side-1', 'Side 1', L, W],
        ['front', 'Front', L + W, L],
        ['side-2', 'Side 2', 2 * L + W, W],
    ];

    const panels: Panel[] = [];
    let parent = '';
    for (const [id, name, x, w] of walls) {
        panels.push({
            id,
            name,
            polygon: rect(x, 0, w, D),
            ...(parent ? { hinge: hinge(pt(x, 0), pt(x, D)), parentId: parent } : {}),
            foldAngle: parent ? 90 : 0,
            side: 'outside',
        });
        parent = id;
    }

    // Manufacturer's joint (glue tab) on the back panel's left edge.
    panels.push({
        id: 'glue',
        name: 'Glue Joint',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'back',
        foldAngle: 90,
        side: 'inside',
    });

    // Top and bottom flaps on each wall.
    for (const [id, name, x, w] of walls) {
        const isLength = id === 'back' || id === 'front';
        const depth = isLength ? opts.lengthFlap : opts.widthFlap;
        if (opts.topFlaps) {
            panels.push({
                id: `top-${id}`,
                name: `Top Flap ${name}`,
                polygon: slotFlap(x, w, 0, 'up', depth, gap),
                hinge: hinge(pt(x, 0), pt(x + w, 0)),
                parentId: id,
                foldAngle: 90,
                side: 'outside',
            });
        }
        panels.push({
            id: `bottom-${id}`,
            name: `Bottom Flap ${name}`,
            polygon: slotFlap(x, w, D, 'down', depth, gap),
            hinge: hinge(pt(x, D), pt(x + w, D)),
            parentId: id,
            foldAngle: 90,
            side: 'outside',
        });
    }

    return panels;
}

/** FEFCO 0201 — Regular Slotted Container (RSC). All flaps half the width; outer flaps meet. */
export function generateRsc(params: BoxParams): DielineResult {
    const { W } = dims(params);
    return buildDielineResult(slottedPanels(params, { lengthFlap: W / 2, widthFlap: W / 2, topFlaps: true }));
}

/** FEFCO 0203 — Full Overlap Slotted Container. Length-wall flaps run the full width and overlap. */
export function generateFullOverlap(params: BoxParams): DielineResult {
    const { W } = dims(params);
    return buildDielineResult(slottedPanels(params, { lengthFlap: W, widthFlap: W / 2, topFlaps: true }));
}

/** FEFCO 0200 — Half Slotted Container (open top). Bottom flaps only. */
export function generateHalfSlotted(params: BoxParams): DielineResult {
    const { W } = dims(params);
    return buildDielineResult(slottedPanels(params, { lengthFlap: W / 2, widthFlap: W / 2, topFlaps: false }));
}

/**
 * FEFCO 0410 — Five Panel Folder. A one-piece blank that wraps the width×height
 * cross-section with a fifth panel glued down, closed by double-thickness end flaps.
 * Good for long, narrow products. Origin at the bottom panel's top-left:
 *
 *     [ends] [bottom][side][ top ][side][5th] [ends]
 */
export function generateFivePanelFolder(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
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
