import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree } from '../three/foldTree';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { generateDieline, validateParams } from './index';
import { flapFields, flapGroups } from './flaps';

/** Macaron box against Pacdora's dieline 10263003 (2.3622 × 2.3622 × 7.0866 in, 0.5 mm white board), from its .ai file. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({ style: 'macaron', length: 60, width: 60, depth: 180, thickness: 0.5, unit: 'mm', construction: 'folding', ...patch });
const result = generateDieline(box());

/** Its creases, as [x1, y1, x2, y2] on the sheet (mm, from the top left corner). */
const CREASES: [number, number, number, number][] = [
    ...([[13, 72.75, 13, 251.75], [73, 72.75, 73, 251.75], [133, 72.25, 133, 252.25], [193, 72.25, 193, 252.25]] as [number, number, number, number][]),
    ...([[133, 72.25, 193, 72.25], [133, 252.25, 193, 252.25], [139, 13, 187, 13], [139, 311.5, 187, 311.5]] as [number, number, number, number][]),
    ...([[73.3, 72.75, 131.935, 72.75], [194.065, 72.75, 252.5, 72.75], [73.3, 251.75, 131.935, 251.75], [194.065, 251.75, 252.5, 251.75]] as [number, number, number, number][]),
];

/** Points of the upper half of its cut outline, from the glue flap round; the lower half mirrors it. */
const CUT: [number, number][] = [
    ...([[0, 160], [0, 76.233], [13, 72.75], [73.3, 72.75], [73.3, 68.75], [76.3, 65.75], [80, 49.725], [88.769, 42.75], [128.5, 42.75], [129.5, 69.25], [131.814, 72.618], [133, 72.25]] as [number, number][]),
    ...([[133, 12.25], [133.5, 7], [140.5, 0], [185.5, 0], [192.5, 7], [193, 12.25], [138.5, 12.25], [139, 13.5], [187, 13.5]] as [number, number][]),
    ...([[194.186, 72.618], [196.5, 69.25], [197.5, 42.75], [237.031, 42.75], [245.8, 49.725], [249.5, 65.75], [252.5, 68.75], [252.5, 160]] as [number, number][]),
];

const toLine = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
const toEdge = (p: Pt, polygon: Pt[]) => Math.min(...polygon.map((a, i) => toLine(p, a, polygon[(i + 1) % polygon.length])));

describe('macaron box vs Pacdora 10263003', () => {
    it('has its sheet size, inside and outside size', () => {
        // 9.9409 × 12.7756 in; inside 2.3386 × 2.3386 × 7.0236, outside 2.378 × 2.378 × 7.1024 in.
        expect(result.overallSize.width).toBeCloseTo(252.5, 2);
        expect(result.overallSize.height).toBeCloseTo(324.5, 2);
        expect(result.sizes?.inner).toEqual({ length: 59.4, width: 59.4, depth: 178.4 });
        expect(result.sizes?.knife).toEqual({ length: 60, width: 60, depth: 180 });
        expect(result.sizes?.outer).toEqual({ length: 60.4, width: 60.4, depth: 180.4 });
    });

    it('cuts along its outline', () => {
        const lines = result.panels.flatMap((p) => [p.polygon, ...(p.slits ?? []).map((l) => (Array.isArray(l) ? l : [l.a, l.b]))]);
        for (const [x, y] of CUT) for (const q of [{ x, y }, { x, y: 324.5 - y }]) expect(Math.min(...lines.map((l) => toEdge(q, l))), `${q.x}, ${q.y}`).toBeLessThan(0.05);
    });

    it('cuts its window in the front', () => {
        const holes = result.panels.flatMap((p) => p.holes ?? []);
        expect(holes).toHaveLength(1);
        const [xs, ys] = [holes[0].map((q) => q.x), holes[0].map((q) => q.y)];
        for (const [v, want] of [[Math.min(...xs), 143], [Math.max(...xs), 183], [Math.min(...ys), 92.25], [Math.max(...ys), 232.25]]) expect(v).toBeCloseTo(want, 2);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.map((d) => d.match(/-?[\d.]+/g)!.map(Number)).map(([x1, y1, x2, y2]) => (x1 + y1 <= x2 + y2 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]));
        const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 0.06);
        for (const line of CREASES) expect(ours.some((l) => near(l, line)), line.join(' ')).toBe(true);
        for (const line of ours) expect(CREASES.some((l) => near(l, line)), line.join(' ')).toBe(true);
    });

    it.each(['outside', 'inside'] as const)('marks the size asked for on its %s', (side) => {
        expect(pickBasicDimensions(generateDieline(box({ length: 70 })), side, box({ length: 70 })).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([70, 60, 180]);
    });

    it('offers the flap sizes Pacdora does', () => {
        expect(flapGroups(box()).map((g) => g.key)).toEqual(['glue', 'tuck', 'dust', 'bleed']);
        const { glue, tuck, dust, bleed } = flapFields(box());
        expect([glue.value, tuck.value, dust.value, bleed.value]).toEqual([13, 13, 30, 3]);
        const set = generateDieline(box({ flapSizes: { dust: 22 } }));
        const flap = set.panels.find((p) => p.id === 'top-dust-1')!.polygon.map((q) => q.y);
        expect(Math.max(...flap) - Math.min(...flap)).toBeCloseTo(22, 1);
    });

    it('shuts its walls, its bottom, then its top, as in its 3D', () => {
        const stage = new Map<string, [number, number]>();
        const walk = (n: ReturnType<typeof buildFoldTree>[number]): void => (stage.set(n.panel.id, n.stage as [number, number]), n.children.forEach(walk));
        buildFoldTree(result.panels).forEach(walk);
        const at = (id: string) => stage.get(id)!;
        expect(at('back')[1]).toBeLessThanOrEqual(at('side-2')[0]);
        expect(at('side-2')[1]).toBeLessThanOrEqual(at('bottom-dust-1')[0]);
        expect(at('bottom-dust-1')[1]).toBeLessThanOrEqual(at('bottom-lid')[0]);
        expect(at('bottom-lid')[1]).toBeLessThanOrEqual(at('top-dust-1')[0]);
        expect(at('top-dust-1')[1]).toBeLessThanOrEqual(at('top-lid')[0]);
    });

    it.each([
        [60, 60, 180, 0.5], [60, 60, 180, 0.3], [60, 60, 180, 1.2], [80, 50, 200, 0.5], [50, 80, 150, 0.5], [120, 60, 160, 0.5], [40, 40, 100, 0.4],
    ])('shuts with nothing through anything but its tucks brushing past the dust flaps: %s × %s × %s mm, %s board', { timeout: 30_000 }, (length, width, depth, thickness) => {
        const params = box({ length, width, depth, thickness });
        expect(validateParams(params)).toEqual([]);
        // As on every tuck carton: the tucks' corners push past the dust flaps' feet on their way in, and are clear of them shut.
        const clashes = foldClashes(generateDieline(params).panels, 0.01);
        expect(summariseClashes(clashes).filter((c) => !/^(top|bottom)-tuck × \1-dust-[12] \(pierce\) @ 0\.(9[5-8]|6[01])–0\.(9[5-8]|6[01]) /.test(c))).toEqual([]);
    });
});
