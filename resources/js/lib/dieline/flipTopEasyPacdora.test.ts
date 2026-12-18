import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '../../types/design';
import { clashesAt, foldClashes, rubbing, summariseClashes } from '../three/foldCollisions';
import { foldShape, foldedBounds } from '../three/foldShape';
import { generateDieline, validateParams } from './index';
import { FLIP_TOP_STAGES } from './styles/flip-top-easy';

/** Easy flip top box against Pacdora's dieline 152210 (3.9606 × 5.9291 × 3.9803 in, 0.5 mm white board), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'flip-top-easy', length: 100.6, width: 150.6, depth: 101.1, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

type Line = [number, number, number, number];
/** The creases on the left half of its sheet (mm from the top left corner); the right half mirrors it. */
const CREASES: Line[] = [
    [12, 99.1, 12, 250.7], [61.8, 99.6, 61.8, 250.2], [112.1, 99.6, 112.1, 250.2], [213.2, 100.3, 213.2, 249.5], [213.6, 100.1, 313.4, 100.1], [213.6, 249.7, 313.4, 249.7],
    [112.6, 49.3, 112.6, 98.535], [112.6, 251.265, 112.6, 300.5], [112.1, 99.6, 212.474, 99.6], [112.1, 250.2, 212.474, 250.2],
];
/** Points of its cut lines on the same half. */
const CUT: [number, number][] = [
    [112.688, 99.226], [112.6, 98.535], [109.1, 96.1], [21.7, 96.1], [18.5, 92.9], [18.5, 62.05], [21.7, 58.85], [37.3, 62.05], [38.3, 71.45], [39.3, 53], [42.5, 49.8], [110.6, 49.8], [112.6, 49.3], [185, 49.3], [210.2, 74.5], [210.2, 96.1], [212.781, 100.072],
    [213.7, 12.5], [226.2, 0], [300.8, 0], [0, 101.1], [2, 99.1], [12, 99.1], [12.5, 100.1], [59.8, 100.1], [61.8, 99.6],
    [109.1, 253.7], [42.5, 253.7], [39.3, 256.9], [38.3, 275.35], [37.3, 265.95], [34.1, 262.75], [18.5, 296.8], [110.6, 300], [185, 300.5], [210.2, 275.3], [226.2, 349.8],
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const lines = (d: string): Pt[][] =>
    d.split('M').filter((s) => s.trim()).map((s) => {
        const n = s.match(/-?[\d.]+/g)!.map(Number);
        const points = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
        return s.includes('Z') ? [...points, points[0]] : points;
    });
const reach = (p: Pt, drawn: Pt[][]) => Math.min(...drawn.flatMap((l) => l.slice(1).map((b, i) => toLine(p, l[i], b))));
const SIZES: [number, number, number, number][] = [
    [100.6, 150.6, 101.1, 0.5], [100, 100, 100, 0.5], [150, 100, 120, 0.3], [60, 90, 60, 0.35], [200, 300, 150, 1.5], [80, 200, 150, 0.5],
];

describe('easy flip top box vs Pacdora 152210', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(result.overallSize.width).toBeCloseTo(527, 2);
        expect(result.overallSize.height).toBeCloseTo(349.8, 2);
        expect(result.sizes?.inner).toEqual({ length: 100, width: 150, depth: 100 });
        expect(result.sizes?.knife).toEqual({ length: 100.6, width: 150.6, depth: 101.1 });
        expect(result.sizes?.outer).toEqual({ length: 101, width: 151, depth: 101.5 });
    });

    it('cuts and creases along its lines', () => {
        const cut = lines(result.cutPath);
        for (const [x, y] of CUT) for (const at of [x, 527 - x]) expect(reach({ x: at, y }, cut), `${at}, ${y}`).toBeLessThan(0.06);
        const creases = result.creasePaths.flatMap(lines);
        for (const [x1, y1, x2, y2] of CREASES)
            for (const u of [0, 0.5, 1]) for (const mirror of [false, true]) {
                const x = x1 + (x2 - x1) * u;
                expect(reach({ x: mirror ? 527 - x : x, y: y1 + (y2 - y1) * u }, creases), `${x1}, ${y1} → ${x2}, ${y2}`).toBeLessThan(0.01);
            }
        expect(creases.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0)).toBeCloseTo(2002.04, 0);
    });

    it.each(['outside', 'inside'] as const)('marks the size asked for on its %s', (side) => {
        expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([100.6, 150.6, 101.1]);
    });

    it('folds each side with its half of the top on the table, then swings both up, as on Pacdora', () => {
        const { end, side, flap, hookBack, hookFront, top, inner } = FLIP_TOP_STAGES;
        [end, flap, hookBack, hookFront, top, inner, side].reduce((before, stage) => {
            expect(stage[0]).toBeGreaterThanOrEqual(before[1]);
            return stage;
        });
        // Shut, the halves meet in the middle over the hooks, and the strips hang beside the side walls.
        const shape = foldShape(result.panels, 1);
        const span = (id: string) => {
            const points = result.panels.find((p) => p.id === id)!.polygon.map((q) => shape.place(id, q).point);
            return { x: [Math.min(...points.map((p) => Math.abs(p.x - points[0].x))), Math.max(...points.map((p) => Math.abs(p.x - points[0].x)))], y: [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))] };
        };
        for (const name of ['left', 'right']) {
            expect(span(`top-${name}`).y.map(Math.round)).toEqual([101, 101]);
            expect(span(`top-${name}`).x[1]).toBeCloseTo(50.3, 2);
            expect(span(`hook-${name}-back`).y[1]).toBeCloseTo(100.6, 2);
            expect(span(`strip-${name}`).y[0]).toBeCloseTo(101.1 - 12, 1);
            expect(span(`strip-${name}`).x[1]).toBeLessThan(0.01);
        }
    });

    it.each(SIZES)('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        const params = box({ length, width, depth, thickness });
        const { panels } = generateDieline(params);
        expect(validateParams(params)).toEqual([]);
        const options = rubbing(params);
        expect(summariseClashes(foldClashes(panels, 0.01, options))).toEqual([]);
        expect(summariseClashes(clashesAt(panels, 1, { planeTol: options.planeTol }))).toEqual([]);
    });

    it.each([...SIZES, [200, 200, 60, 0.5], [300, 150, 40, 0.5], [150, 200, 80, 1]] as [number, number, number, number][])('keeps its top panels above the floor: %s × %s × %s mm, %s board', (length, width, depth, thickness) => {
        const { panels } = generateDieline(box({ length, width, depth, thickness }));
        for (let p = 0; p <= 1.0001; p += 0.01) expect(foldedBounds(panels, p).min.y, p.toFixed(2)).toBeGreaterThan(-0.01);
    });
});
