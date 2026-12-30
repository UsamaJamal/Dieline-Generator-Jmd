import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import reference from './reference/square-box-10001001.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 10001001, Manufacture 60 × 60 × 60 mm in 350 g white. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'square-box', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
});

type Line = Pt[];
const lines = (paths: string[]): Line[] => paths.flatMap((d) => svgPathToPolylines(d, { arcSegments: 64 })).map((l) => l.pts);
const closed = (paths: string[]): Line[] =>
    lines(paths.flatMap((d) => d.split(/(?=M)/))).map((l, i) => (paths.flatMap((d) => d.split(/(?=M)/))[i].includes('Z') ? [...l, l[0]] : l));

/** Points every `step` mm along lines. */
const walk = (drawn: Line[], step = 0.5): Pt[] =>
    drawn.flatMap((l) =>
        l.slice(1).flatMap((b, i) => {
            const a = l[i];
            const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
            return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
        }),
    );
const toSegment = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The furthest any point of `from` is from `to`. */
const furthest = (from: Line[], to: Line[]) => {
    const segments = to.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const));
    let worst = { off: 0, at: { x: 0, y: 0 } };
    for (const p of walk(from)) {
        let near = Infinity;
        for (const [a, b] of segments) {
            if (Math.min(a.x, b.x) - p.x > near || p.x - Math.max(a.x, b.x) > near || Math.min(a.y, b.y) - p.y > near || p.y - Math.max(a.y, b.y) > near) continue;
            near = Math.min(near, toSegment(p, a, b));
        }
        if (near > worst.off) worst = { off: near, at: p };
    }
    return worst;
};
const total = (drawn: Line[]) => drawn.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0);

/** The reference draws every line on its own, its bleed in short quadratic curves: those as short lines. */
const fine = (d: string) => {
    const [, x0, y0, x1, y1, x2, y2] = /^M([-\d.]+) ([-\d.]+)Q([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)$/.exec(d)?.map(Number) ?? [];
    if (y2 === undefined) return d;
    return `M${x0} ${y0}` + Array.from({ length: 24 }, (_, k) => {
        const t = (k + 1) / 24, u = 1 - t;
        return `L${u * u * x0 + 2 * u * t * x1 + t * t * x2} ${u * u * y0 + 2 * u * t * y1 + t * t * y2}`;
    }).join('');
};

const REFERENCE = {
    cut: closed(reference.cut.map(fine)),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed.map(fine)),
};

/** Pacdora's drawing at the default size, read 2026-12-28: board, sheet, cut and crease. */
const BOARDS: [string, number, [number, number], number, number][] = [
    ['art-200g', 0.2, [252.5, 205.4], 1116.435, 694.7],
    ['white-210g', 0.27, [252.5, 205.2], 1116.118, 694.55],
    ['white-250g', 0.35, [252.5, 205.35], 1117.058, 691.851],
    ['white-300g', 0.42, [252.5, 205.12], 1117.07, 691.115],
    ['white-350g', 0.5, [252.5, 205], 1117.081, 690.405],
    ['white-400g', 0.55, [252.5, 205.45], 1116.702, 689.812],
    ['corrugated-n', 1, [252, 205], 1115.668, 684.411],
    ['corrugated-f', 1.2, [252, 204.8], 1115.791, 682.408],
    ['corrugated-e', 1.5, [252, 204.5], 1115.912, 679.615],
];

describe('square box vs Pacdora 10001001', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.06], ['crease', 0.06], ['bleed', 0.5]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(total(lines(r.creasePaths)), 'crease').toBeCloseTo(crease, 1);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(0.15);
    });

    it('lists the groups, codes and sizes of the Details panel', () => {
        const codes = flapGroups(box()).map((g) => [g.label, ...g.more.map((f) => f.code)]);
        expect(codes).toEqual([
            ['Glue flap', 'GT'],
            ['Tuck flap', 'E', 'CR', 'CT', 'CX', 'Y1', 'Y2', 'CR1'],
            ['Dust flap', 'AR', 'ATT', 'AX1', 'S', 'NX', 'NY', 'AX', 'AXX', 'AS', 'R', 'OF'],
            ['Bleed'],
        ]);
        const values = (p: BoxParams) => flapGroups(p).map((g) => [g.size, ...g.more.map((f) => f.key)].map((key) => Math.round(resolveFlaps(p)[key] * 100) / 100));
        expect(values(box())).toEqual([[13, 15], [13, 6, 7, 0, 0.5, 0.75, 0.5, 0.5], [30, 9, 13, 0.3, 4, 3, 3, 3.5, 4.5, 3.5, 0.65, 0.5], [3]]);
        expect(values(box({ thickness: 1.5 }))).toEqual([[13, 15], [13, 6, 7, 0, 1.5, 1.5, 1.5, 1.5], [30, 9, 13, 1.5, 4, 3, 3, 4.5, 5.5, 4.5, 1.8, 1.5], [5]]);
        expect(values(box({ length: 25, width: 25, depth: 25 }))).toEqual([[13, 15], [6, 3, 3, 0, 0.5, 0.75, 0.5, 0.5], [12, 1, 13, 0.3, 3, 2, 2, 2.5, 3.5, 2.5, 0.65, 0.5], [3]]);
        expect(values(box({ length: 400, width: 300, depth: 200 }))).toEqual([[45, 15], [25, 11, 13, 0, 0.5, 0.75, 0.5, 0.5], [163, 40, 13, 0.3, 9, 3, 3, 3.5, 4.5, 3.5, 0.65, 0.5], [3]]);
    });

    it('offers the boards Pacdora does, at its thickness', () => {
        expect(['n', 'f', 'e', 'b', 'custom'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3, 1.5]);
        for (const slug of ['corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'kraft-120g']) expect(boxStock(box(), slug), slug).toBe('greyed');
        // The list grows with the length: read at 30, 31, 60, 61, 161, 165, 210 and 211 mm.
        const heaviest = (length: number) => ['n', 'f', 'e', 'b', 'c', 'be', 'a'].filter((f) => boxStock(box({ length }), `corrugated-${f}`) === 'on').pop();
        expect([30, 31, 60, 61, 161, 165, 210, 211].map(heaviest)).toEqual([undefined, 'e', 'e', 'b', 'b', 'be', 'be', 'a']);
        expect(boxStock(box({ length: 30 }), 'white-400g')).toBe('greyed');
        expect(thicknessRange(box(), 'corrugated-e')).toMatchObject({ min: 1.1, max: 1.5 });
        expect(thicknessRange(box(), 'corrugated-custom')).toMatchObject({ min: 0.8, max: 1.5 });
        expect(thicknessRange(box({ length: 100 }), 'corrugated-custom')).toMatchObject({ min: 0.8, max: 3 });
        expect(editorCatalogueMeasurement(box(), 'square-box')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length on the back, width on the side and height on the front', () => {
        const sized = box({ length: 80, width: 50, depth: 70 });
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(generateDieline(sized), side, sized).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([80, 50, 70]);
    });

    // Read on Pacdora 2026-12-28 with its tab in front; in a tab behind another it leaves these arrows out.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = (p: BoxParams) => buildOverallDimensionSpecs(generateDieline(p));
        expect(specs(box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([252.5, 205]);
    });

    it('stays whole at other box sizes and folds up in one piece', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('square-box', result, p, 0.5)).toHaveLength(1);
        for (const [length, width, depth] of [[20, 20, 20], [40, 40, 60], [60, 30, 20], [350, 200, 150], [400, 60, 80]]) for (const thickness of [0.2, 0.5, 3]) {
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, `${length} ${width} ${depth} ${thickness}`).not.toMatch(/NaN|Infinity/);
            for (const p of r.panels) {
                const area = Math.abs(p.polygon.reduce((sum, a, i) => { const b = p.polygon[(i + 1) % p.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${p.id} at ${length} ${width} ${depth} ${thickness}`).toBeGreaterThan(1);
            }
        }
    });
});
