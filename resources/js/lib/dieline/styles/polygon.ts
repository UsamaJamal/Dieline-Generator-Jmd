import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { chamferFlap, clamp, dims, DOWN, flap, hinge, LEFT, UP } from './parts';

/**
 * Footprint of a polygon box that fills a length × width rectangle: an elongated hexagon
 * (120° corners) or an octagon (45° chamfers). `edges` run round the box starting with the
 * back; `outline` is the footprint drawn standing on the back edge (0,0)→(back,0), growing up.
 */
export function polygonFootprint(L: number, W: number, sides: 6 | 8) {
    if (sides === 6) {
        const s = W / Math.sqrt(3);
        const a = L - s;
        const h = s / 2;
        return {
            edges: [a, s, s, a, s, s],
            turn: 60,
            back: a,
            outline: [pt(0, 0), pt(a, 0), pt(a + h, -W / 2), pt(a, -W), pt(0, -W), pt(-h, -W / 2)],
            /** How far the outline overhangs the back edge per mm of height (dust flaps must taper more). */
            slope: 1 / Math.sqrt(3),
        };
    }
    const c = Math.min(L, W) / (2 + Math.SQRT2);
    const a = L - 2 * c;
    const b = W - 2 * c;
    const d = c * Math.SQRT2;
    return {
        edges: [a, d, b, d, a, d, b, d],
        turn: 45,
        back: a,
        outline: [pt(0, 0), pt(a, 0), pt(a + c, -c), pt(a + c, -W + c), pt(a, -W), pt(0, -W), pt(-c, -W + c), pt(-c, -c)],
        slope: 1,
    };
}

/** Smallest length that still leaves a usable back edge (mm). */
export const minPolygonLength = (W: number, sides: 6 | 8) => (sides === 6 ? W / Math.sqrt(3) + 10 : 20);

/**
 * Hexagon / octagon box with tuck ends: the walls fold round the footprint, a footprint-shaped
 * lid hinged on the back wall tucks into the front wall, and the other walls carry tapered dust
 * flaps. The bottom is the same, hinged on the front wall (reverse tuck).
 * Options: `sides` (6 or 8), `window` in the front wall.
 */
export function polygonPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const sides = params.options?.sides === 8 ? 8 : 6;
    const fp = polygonFootprint(L, W, sides);
    const front = sides / 2;
    const glue = clamp(Math.min(...fp.edges) * 0.3, 8, 15);
    const glueTaper = Math.min(glue * 0.6, D / 4);
    const tuck = Math.min(clamp(W * 0.3, 8, 25), D / 2);
    const taperRatio = fp.slope * 1.08;

    const xs: number[] = [];
    fp.edges.reduce((x, e) => (xs.push(x), x + e), 0);

    const panels: Panel[] = fp.edges.map((e, i) =>
        i === 0
            ? { id: 'wall-0', name: 'Back', polygon: rect(0, 0, e, D), foldAngle: 0, side: 'outside' }
            : {
                  id: `wall-${i}`,
                  name: i === front ? 'Front' : `Wall ${i}`,
                  polygon: rect(xs[i], 0, e, D),
                  hinge: hinge(pt(xs[i], 0), pt(xs[i], D)),
                  parentId: `wall-${i - 1}`,
                  foldAngle: fp.turn,
                  foldStage: [0, 0.3],
                  side: 'outside',
              },
    );
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, D)),
        parentId: 'wall-0',
        foldAngle: fp.turn,
        foldStage: [0.1, 0.3],
        foldBiasDeg: 0.4,
        side: 'inside',
    });

    // Lids: the footprint on the back wall's top edge and, mirrored, on the front wall's bottom edge.
    const lid = (id: 'top' | 'bottom', x0: number): Pt[] =>
        fp.outline.map((p) => (id === 'top' ? pt(x0 + p.x, p.y) : pt(x0 + fp.back - p.x, D - p.y)));
    const xf = xs[front];
    panels.push(
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: lid('top', 0),
            hinge: hinge(pt(0, 0), pt(fp.back, 0)),
            parentId: 'wall-0',
            foldAngle: 90,
            foldStage: [0.72, 0.92],
            side: 'outside',
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: chamferFlap(pt(0, -W), pt(fp.back, -W), UP, tuck, tuck * 0.45),
            hinge: hinge(pt(0, -W), pt(fp.back, -W)),
            parentId: 'top-lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
        {
            id: 'bottom-lid',
            name: 'Bottom Lid',
            polygon: lid('bottom', xf),
            hinge: hinge(pt(xf, D), pt(xf + fp.back, D)),
            parentId: `wall-${front}`,
            foldAngle: 90,
            foldStage: [0.4, 0.58],
            side: 'outside',
        },
        {
            id: 'bottom-tuck',
            name: 'Bottom Tuck',
            polygon: chamferFlap(pt(xf, D + W), pt(xf + fp.back, D + W), DOWN, tuck, tuck * 0.45),
            hinge: hinge(pt(xf, D + W), pt(xf + fp.back, D + W)),
            parentId: 'bottom-lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            side: 'inside',
        },
    );

    // Dust flaps on the other walls, tapered steeper than the lid's overhang so they never overlap it.
    fp.edges.forEach((e, i) => {
        if (i === 0 || i === front) return;
        const height = Math.min(e / (2 * taperRatio) - 1, W * 0.4);
        if (height < 4) return;
        const taper = height * taperRatio;
        for (const [end, y, out] of [
            ['top', 0, UP],
            ['bottom', D, DOWN],
        ] as const) {
            panels.push({
                id: `${end}-dust-${i}`,
                name: `${end === 'top' ? 'Top' : 'Bottom'} Dust Flap ${i}`,
                polygon: flap(pt(xs[i], y), pt(xs[i] + e, y), out, height, taper),
                hinge: hinge(pt(xs[i], y), pt(xs[i] + e, y)),
                parentId: `wall-${i}`,
                foldAngle: 90,
                foldStage: end === 'top' ? [0.58, 0.76] : [0.28, 0.44],
                foldBiasDeg: 0.5,
                side: 'inside',
            });
        }
    });

    return withWindow(panels, `wall-${front}`, params.options?.window);
}

export function generatePolygon(params: BoxParams): DielineResult {
    return buildDielineResult(polygonPanels(params));
}
