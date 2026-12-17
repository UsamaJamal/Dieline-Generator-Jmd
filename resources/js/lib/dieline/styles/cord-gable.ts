import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { boardGap } from '../flapSpecs';
import { resolveFlaps } from '../flaps';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle } from './options';
import { dims, fillet, flap, hinge, LEFT } from './parts';
import { snapLockMotion } from './popcorn';

/**
 * Roofing cord buckle bottom box, laid out like Pacdora's (dieline 112047, read off its
 * 70 × 50 × 60 mm, 0.5 mm sheet): a carton with a pitched roof held shut by a cord, and a snap lock
 * ("buckle") bottom that needs no glue.
 *
 *          back      side 1    front     side 2
 *          band                band                 the cord goes through both bands' holes
 *          slope  \ gable /    slope  \ gable /     the gable ends' wings fold in under the slopes
 *   [glue][wall]  [wall]      [wall]  [wall]
 *          notch    side tab   tongue   side tab    bottom flaps
 *
 * `depth` is the height of the walls, up to the eaves.
 */

const DEG = Math.PI / 180;
/** Eight equal steps: two for the walls, four for the bottom (snapLockMotion), the wings, the roof. */
const STEP = 1 / 8;

export function cordGablePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const gap = f.lockGap;
    /** The last wall is a little narrower, so the glue joint does not bulge. */
    const W2 = W - boardGap(t);
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };

    /* The roof: it leans in until both bands stand back to back over the middle. */
    const lean = Math.asin(Math.min(1, Math.max(0, W / 2 - t) / f.roof)) / DEG;
    const roof = (id: 'back' | 'front', name: string): Panel[] => {
        const x0 = x[id];
        const eave = hinge(pt(x0, 0), pt(x0 + L, 0));
        const ridge = hinge(pt(x0, -f.roof), pt(x0 + L, -f.roof));
        const hole = (dir: 1 | -1) => circle(x0 + L / 2 + (dir * f.cordSpacing) / 2, -f.roof - f.ridge / 2, f.cordRadius, 24);
        const foldStage: [number, number] = [7 * STEP, 1];
        return [
            { id: `${id}-roof`, name: `${name} Roof`, polygon: rect(x0, -f.roof, L, f.roof), hinge: eave, parentId: id, foldAngle: lean, foldStage, side: 'outside' },
            {
                id: `${id}-band`,
                name: `${name} Cord Band`,
                polygon: rect(x0, -f.roof - f.ridge, L, f.ridge),
                hinge: ridge,
                parentId: `${id}-roof`,
                // Back upright, whatever the slope's lean.
                foldAngle: -lean,
                foldStage,
                side: 'outside',
                holes: [hole(-1), hole(1)],
            },
        ];
    };

    /* A gable end: the triangle carries its wall on, its two wings fold in along the slopes. */
    const peak = f.gableHeight;
    const gable = (n: '1' | '2', x0: number, w: number): Panel[] => {
        const top = pt(x0 + w / 2, -peak);
        const wing = (end: 'a' | 'b'): Panel => {
            const foot = pt(end === 'a' ? x0 : x0 + w, 0);
            const dir = end === 'a' ? 1 : -1;
            const run = W / 2 / peak;
            // The wing's free edge runs `roofGlue` from the crease, parallel to it.
            const up = f.roofGlue * Math.sqrt(1 + 1 / (run * run));
            const outline = [foot, pt(foot.x, -up), pt(foot.x + dir * (peak - up) * run, -peak), top];
            return {
                id: `side-${n}-wing-${end}`,
                name: `Gable ${n} Wing ${end === 'a' ? 'Left' : 'Right'}`,
                polygon: end === 'a' ? outline : outline.reverse(),
                hinge: hinge(foot, top),
                parentId: `side-${n}-gable`,
                foldAngle: 90,
                foldStage: [6 * STEP, 7 * STEP],
                side: 'inside',
            };
        };
        return [
            {
                id: `side-${n}-gable`,
                name: `Gable ${n}`,
                polygon: [pt(x0, 0), top, pt(x0 + w, 0)],
                hinge: hinge(pt(x0, 0), pt(x0 + w, 0)),
                parentId: `side-${n}`,
                foldAngle: 0,
                side: 'outside',
            },
            wing('a'),
            wing('b'),
        ];
    };

    /* The snap lock bottom. `edge`: how far the notch starts from the corner; the side flaps' tabs
       start there too, so they go in through the notch along with the tongue. */
    const half = W / 2;
    const reach = half + f.notchDepth;
    const edge = (L - f.notchWidth) / 2;
    const foot = edge + f.sideTab;
    const tongueEdge = edge + gap / 2;
    const root = gap * 0.8;
    const r = f.tongueRadius;
    const motion = snapLockMotion({ W, half, notchEdge: edge, side: foot, through: true }, STEP);

    const notched = [pt(gap, 0), pt(gap, reach), pt(edge, reach), pt(edge, half), pt(L - edge, half), pt(L - edge, reach), pt(L - gap, reach), pt(L - gap, 0)];
    const tongue = [pt(tongueEdge, half), pt(tongueEdge, reach), pt(L - tongueEdge, reach), pt(L - tongueEdge, half)];

    const sideFlap = (n: '1' | '2', x0: number, w: number, layer: number): Panel[] => {
        // Measured from the notched wall's corner: side 1 has it on its left, side 2 on its right.
        const place = (points: Pt[]) => {
            const placed = points.map((q) => pt(n === '1' ? x0 + q.x : x0 + w - q.x, D + q.y));
            return n === '1' ? placed : placed.reverse();
        };
        const mid = w - half;
        const out = f.sideTab * Math.tan(f.tabAngle * DEG);
        // Flap and tab as one outline, then parted on the notch's edge: the tab's round can run on into the flap.
        const whole = fillet([pt(root, 0), pt(mid, edge), pt(mid - out, foot), pt(w - gap, foot), pt(w - gap, 0)], 2, f.sideTabRadius, 8, 0.9);
        const bend = whole.findIndex((q, i) => i > 1 && q.x > mid + 1e-6);
        const [from, to] = [whole[bend - 1], whole[bend]];
        const low = from.y + ((to.y - from.y) * (mid - from.x)) / (to.x - from.x);
        const line = place([pt(mid, edge), pt(mid, low)]);
        return [
            {
                id: `bottom-side-${n}`,
                name: `Bottom Flap Side ${n}`,
                polygon: place([pt(root, 0), pt(mid, edge), pt(mid, low), ...whole.slice(bend)]),
                hinge: hinge(pt(x0, D), pt(x0 + w, D)),
                parentId: `side-${n}`,
                ...motion.flap('side'),
                stackLayer: layer,
                side: 'inside',
            },
            {
                id: `bottom-side-${n}-tab`,
                name: `Bottom Flap Side ${n} Tab`,
                polygon: place([pt(mid, edge), ...whole.slice(2, bend), pt(mid, low)]),
                hinge: hinge(line[0], line[1]),
                parentId: `bottom-side-${n}`,
                faceOf: `bottom-side-${n}`,
                ...motion.sideTab,
                stackLayer: layer + 3,
                side: 'inside',
            },
        ];
    };
    const at = (x0: number, points: Pt[]) => points.map((q) => pt(x0 + q.x, D + q.y));

    const wall = (id: string, name: string, x0: number, w: number): Pick<Panel, 'id' | 'name' | 'polygon' | 'side'> => ({ id, name, polygon: rect(x0, 0, w, D), side: 'outside' });
    const round: [number, number] = [0, STEP];
    return [
        { ...wall('back', 'Back', x.back, L), hinge: hinge(pt(x.side1, 0), pt(x.side1, D)), parentId: 'side-1', foldAngle: 90, foldStage: round },
        { ...wall('side-1', 'Side 1', x.side1, W), hinge: hinge(pt(x.front, 0), pt(x.front, D)), parentId: 'front', foldAngle: 90, foldStage: round },
        { ...wall('front', 'Front', x.front, L), foldAngle: 0 },
        // Last, over the glue flap.
        { ...wall('side-2', 'Side 2', x.side2, W2), hinge: hinge(pt(x.side2, 0), pt(x.side2, D)), parentId: 'front', foldAngle: 90, foldStage: [STEP, 2 * STEP] },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: flap(pt(0, gap), pt(0, D - gap / 2), LEFT, f.glue, f.glue * Math.tan(f.glueAngle * DEG)),
            hinge: hinge(pt(0, gap), pt(0, D - gap / 2)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: round,
            side: 'inside',
        },
        ...roof('back', 'Back'),
        ...gable('1', x.side1, W),
        ...roof('front', 'Front'),
        ...gable('2', x.side2, W2),
        {
            id: 'bottom-back',
            name: 'Bottom Flap Back (notch)',
            polygon: at(x.back, fillet(fillet(notched, 5, r, 8), 2, r, 8)),
            hinge: hinge(pt(x.back, D), pt(x.back + L, D)),
            parentId: 'back',
            ...motion.flap('notch'),
            stackLayer: 2,
            side: 'outside',
        },
        ...sideFlap('1', x.side1, W, 1),
        ...sideFlap('2', x.side2, W2, 1.5),
        {
            id: 'bottom-front',
            name: 'Bottom Flap Front (tongue)',
            polygon: at(x.front, [pt(root, 0), pt(tongueEdge, half), pt(L - tongueEdge, half), pt(L - root, 0)]),
            hinge: hinge(pt(x.front, D), pt(x.front + L, D)),
            parentId: 'front',
            ...motion.flap('tongue'),
            stackLayer: 0,
            side: 'outside',
        },
        {
            id: 'bottom-front-tab',
            name: 'Bottom Flap Front Tongue',
            polygon: at(x.front, fillet(fillet(tongue, 2, r, 8), 1, r, 8)),
            hinge: hinge(...(at(x.front, [pt(tongueEdge, half), pt(L - tongueEdge, half)]) as [Pt, Pt])),
            parentId: 'bottom-front',
            faceOf: 'bottom-front',
            ...motion.tongue,
            stackLayer: 3,
            side: 'outside',
        },
    ];
}

export function generateCordGable(params: BoxParams): DielineResult {
    return buildDielineResult(cordGablePanels(params), { bleed: resolveFlaps(params).bleed, tidyBleed: params.flapSizes?.bleed !== undefined });
}
