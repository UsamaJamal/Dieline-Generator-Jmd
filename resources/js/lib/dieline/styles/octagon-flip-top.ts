import { octagon158080Drawing } from './octagon158080Stock';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, offset, polygonsToPath, pt, round, signedArea, toMm, type Segment } from '../geometry';
import pdf from '../reference/octagon-flip-top-158080.json';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';

/** Keep legacy drawings on the PDF. Allow the 4-decimal inch labels printed on the reference. */
export function matchesOctagon158080(p: BoxParams) {
    const sizes = [p.length, p.width, p.depth, p.thickness];
    const bleed = p.flapSizes?.bleed;
    const drawing = octagon158080Drawing(p);
    if (drawing && p.measuredEditorStock !== pdf.stock) {
        return Math.abs(toMm(p.thickness, p.unit) - drawing.t) <= (p.unit === 'in' ? .00127 : .000001)
            && (bleed === undefined || bleed === 0 || Math.abs(toMm(bleed, p.unit) - drawing.bleedMm) < .00127);
    }
    return p.construction === 'corrugated'
        && !Object.values(p.options ?? {}).some(Boolean)
        && !Object.entries(p.flapSizes ?? {}).some(([key, value]) => key !== 'standard' && key !== 'bleed' && value !== undefined)
        && (bleed === undefined || bleed === 0 || Math.abs(toMm(bleed, p.unit) - pdf.bleedMm) < .00127)
        && sizes.every((v, i) => Math.abs(toMm(v, p.unit) - pdf.input[i]) <= (p.unit === 'in' ? .00127 : .000001))
        && (!p.measuredEditorStock || p.measuredEditorStock === pdf.stock);
}

// PDF stroke operators in drawing millimetres. A pair is a vertex, a sextet
// holds the two control points and the end of a cubic Bézier segment.
function trace(stroke: number[][], steps = 24): Pt[] {
    const points: Pt[] = [];
    for (const cmd of stroke) {
        const [x, y, bx, by, cx, cy] = cmd;
        if (cmd.length === 2) {
            points.push(pt(x, y));
            continue;
        }
        const a = points.at(-1)!;
        for (let i = 1; i <= steps; i++) {
            const t = i / steps, s = 1 - t;
            const coord = (start: number, b: number, c: number, d: number) =>
                s ** 3 * start + 3 * s * s * t * b + 3 * s * t * t * c + t ** 3 * d;
            points.push(pt(coord(a.x, x, bx, cx), coord(a.y, y, by, cy)));
        }
    }
    return points;
}

function path(points: Pt[], closed: boolean) {
    return 'M' + points.map(p => round(p.x, 6) + ' ' + round(p.y, 6)).join(' L') + (closed ? ' Z' : '');
}

const score = (i: number): Segment => {
    const [x, y, u, v] = pdf.scores[i];
    return { a: pt(x, y), b: pt(u, v) };
};

// All panel boundaries are fixed even when units change or bleed is hidden.
let safePath: string | undefined;

/** Pacdora 158080, 250 × 250 × 50 mm Manufacture, 1.5 mm E-flute, 5 mm print bleed. */
function archivedOctagon(params: BoxParams): DielineResult {
    const wing = pdf.wings.map(w => trace(w));
    const slots = pdf.slots.map(s => trace(s));
    const thumb = trace(pdf.thumb);
    const outline = trace(pdf.outline);
    const perimeter = (start: number, end: number) => trace(pdf.outline.slice(start, end + 1));
    const panels: Panel[] = [];
    function fold(id: string, name: string, polygon: Pt[], parentId: string, hinge: Segment, foldStage: [number, number], foldAngle = 90) {
        const panel: Panel = {
            id, name, parentId, hinge, foldStage, foldAngle, side: 'outside',
            polygon: signedArea(polygon) < 0 ? polygon.slice().reverse() : polygon,
        };
        panels.push(panel);
        return panel;
    }

    // Straight walls and their eight wings. Only the spine extends the
    // additional 2 mm beyond the ends of its two wing scores.
    const sides = ['Front', 'Spine', 'Left', 'Right'];
    const walls = ['front', 'spine', 'left', 'right'];
    const edges = [11, 5, 2, 8].map(score);
    const vertex = (i: number) => pt(pdf.outline[i][0], pdf.outline[i][1]);
    const outer = [0, 55, 11, 44, 5, 6, 50, 49].map(vertex);
    const topEdges = [[outer[1], outer[0]], [...perimeter(11, 12), ...perimeter(43, 44)], [outer[4], outer[5]], [outer[7], outer[6]]];
    for (const [i, edge] of edges.entries()) {
        fold(walls[i], sides[i] + ' wall', [edge.a, ...topEdges[i], edge.b], 'base', edge, [0, .20]);
    }
    const wingScores = [12, 13, 14, 16, 18, 17, 20, 19];
    for (const [i, points] of wing.entries()) {
        const side = Math.floor(i / 2);
        fold('wing-' + i, sides[side] + ' wing ' + (1 + i % 2), [outer[i], ...points], walls[side], score(wingScores[i]), [.2, .32], 45);
    }

    // The floor follows each slot through both rounded ends. Its two
    // flanking score runs make a single split hinge for the diagonal wall.
    const base: Pt[] = [], guide: Pt[] = [];
    const pairs = [[0, 4], [2, 5], [3, 7], [1, 6]];
    const tipsAt = [[2, 3], [9, 8], [46, 47], [53, 52]];
    for (const [i, [first, second]] of pairs.entries()) {
        const a = wing[first], b = wing[second];
        const corner = [0, 1, 3, 2][i];
        const slot = slots[corner];
        function floorEdge(points: Pt[]) {
            const edge = [a[7], a[6], ...points, b[1], b[0]];
            return i % 2 ? edge.reverse() : edge;
        }
        base.push(...floorEdge(slot));
        // The local 3 mm safe inset only needs four steps per slot arc
        // (under 0.01 mm chord error). Keep full precision on all outputs.
        if (!safePath) guide.push(...floorEdge(trace(pdf.slots[corner], 4)));
        const id = 'diagonal-' + i, label = 'Corner ' + (i + 1);
        // A slight outward wall angle clears the side tucks at the lip.
        // The rim levels at closure and each lock sits in its floor slot.
        const lean = 2.9;
        const wall = fold(id, label + ' wall', [...a.slice(2, 7), ...b.slice(1, 6)],
            'base', { a: a[6], b: b[1] }, [.32, .49], 90 - lean);
        wall.hingeGaps = [{ a: slot[0], b: slot.at(-1)! }];
        // Hold the rim up while the return swings in. Lower both together
        // to seat the tongue in its 4 mm slot without crossing the floor.
        const rim = fold(id + '-rim', label + ' rim', [a[1], a[2], b[5], b[6]], id, score(21 + corner), [.49, .72], 90 + lean);
        const tip = tipsAt[i].map(vertex);
        const lock = fold(id + '-lock', label + ' return', [a[1], a[0], ...tip, b[7], b[6]], id + '-rim', score(30 + corner), [.49, .72], 92 - lean);
        rim.foldCurve = [{ at: .4, angle: 65 + lean }, { at: .8, angle: 65 + lean }];
        lock.foldCurve = [{ at: .4, angle: 0 }, { at: .8, angle: 117 - lean }];
    }
    panels.unshift({ id: 'base', name: 'Base', polygon: base, side: 'outside', foldAngle: 0 });

    // Each side tuck has a 1 mm shoulder at either end. The 15 mm
    // semicircle in the front tuck stays attached along its diameter.
    const lid = [...perimeter(12, 14), ...perimeter(21, 24), ...perimeter(31, 34), ...perimeter(41, 43)];
    // Hold the lid clear of the rear corners during assembly, then
    // tuck the side flaps inward and release them as the lid closes.
    const cover = fold('lid', 'Lid', lid, 'spine', score(15), [.2, 1]);
    cover.foldCurve = [{ at: .1, angle: -90 }, { at: .7, angle: -90 }];
    const near = fold('lid-near', 'Left tuck', perimeter(14, 21), 'lid', score(25), [.64, 1]);
    const far = fold('lid-far', 'Right tuck', perimeter(34, 41), 'lid', score(29), [.64, 1]);
    near.foldCurve = far.foldCurve = [{ at: .47, angle: 110 }, { at: .96, angle: 110 }];
    const front = fold('lid-tuck', 'Front tuck', perimeter(24, 31), 'lid',
        { a: score(26).a, b: score(28).b }, [.74, 1]);
    front.foldFollow = 'tuck';
    front.foldBiasDeg = 1;
    front.slits = thumb.slice(1).map((b, i) => ({ a: thumb[i], b }));

    const bleed = params.flapSizes?.bleed === 0 ? 0 : pdf.bleedMm;
    const { width, height } = bounds([outline]);
    safePath ??= polygonsToPath(offset(panels.map(p => p.id === 'base' ? guide : p.polygon), -SAFE_MM));
    return {
        panels,
        foldPlane: 'center',
        bleed,
        safePath,
        overallSize: { width, height },
        cutPath: [path(outline, true), ...wing.map(w => path(w, false)), path(thumb, false), ...slots.map(s => path(s, true))].join(' '),
        creasePaths: pdf.scores.map(([x, y, u, v]) => 'M' + x + ' ' + y + ' L' + u + ' ' + v),
        bleedPath: bleed ? path(trace(pdf.bleed), true) : '',
        dxfBleed: !!bleed,
    };
}

// Face order in the 158080 editor. The thumb is a separate print mask
// bounded by its slit and the middle score of the front tuck.
const faceIds = [
    'base', 'front', 'spine', 'wing-0', 'wing-1', 'wing-2', 'wing-3',
    'left', 'right', 'wing-4', 'wing-5', 'wing-6', 'wing-7',
    'diagonal-0', 'diagonal-1', 'diagonal-3', 'diagonal-2',
    'lid', 'lid-near', 'lid-far', 'lid-tuck', 'thumb',
    'diagonal-0-rim', 'diagonal-0-lock', 'diagonal-1-rim', 'diagonal-1-lock',
    'diagonal-3-rim', 'diagonal-3-lock', 'diagonal-2-rim', 'diagonal-2-lock',
];
const safeGuides = new Map<string, string>();

function facePolygon(d: string, arcSegments: number) {
    const points = svgPathToPolylines(d, { arcSegments })[0].pts;
    return points.filter((p, i) => {
        const next = points[(i + 1) % points.length];
        return Math.hypot(p.x - next.x, p.y - next.y) > 1e-7;
    });
}

export function generateOctagonFlipTop(params: BoxParams): DielineResult {
    const archived = archivedOctagon(params);
    const drawing = octagon158080Drawing(params);
    const stock = params.measuredEditorStock;
    if (!drawing || !stock || stock === pdf.stock) return archived;

    // Keep the archived folding preview. Only the flat drawing and exports
    // use the selected 2D masks, corner locks and separate score runs.
    const flatPanels = drawing.faces.map((d, i): Panel => {
        const id = faceIds[i];
        const name = archived.panels.find(p => p.id === id)?.name ?? 'Thumb';
        return { id, name, polygon: facePolygon(d, 128), side: 'outside', foldAngle: 0 };
    });
    let guide = safeGuides.get(stock);
    if (!guide) {
        guide = polygonsToPath(offset(drawing.faces.map(d => facePolygon(d, 32)), -SAFE_MM));
        safeGuides.set(stock, guide);
    }
    // The corner slits on paper are open paths. Closing them would remove
    // a strip of board across each split crease.
    const cuts = svgPathToPolylines(drawing.cut, { precise: true });
    const { width, height } = bounds(cuts.map(c => c.pts));
    const bleed = params.flapSizes?.bleed === 0 ? 0 : drawing.bleedMm;
    const print = svgPathToPolylines(drawing.bleed, { precise: true })[0];
    return {
        ...archived,
        flatPanels,
        overallSize: { width, height },
        safePath: guide,
        cutPath: cuts.map(c => path(c.pts, c.closed)).join(' '),
        creasePaths: drawing.scores.map(([x, y, u, v]) => path([pt(x, y), pt(u, v)], false)),
        bleed,
        bleedPath: bleed ? path(print.pts.map(p => pt(p.x - bleed, p.y - bleed)), true) : '',
        dxfBleed: !!bleed,
    };
}
