import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { boxStock } from '../three/boxStock';
import reference from './reference/snap-back-open-103010.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 103010, Manufacture 120.6 × 60.6 × 161.6 mm in 350 g white. The reference is the user's own .dxf. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'snap-back-open', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** Pacdora's Info panel at the default size, read 2026-12-24: board, sheet, cut, crease, inner and outer size. */
const BOARDS: [string, number, [number, number], number, number, number[], number[]][] = [
    ['art-200g', 0.2, [377.9, 283.2], 1687.02, 1350.5, [120.4, 60.4, 161.4], [120.8, 60.8, 162.2]],
    ['white-210g', 0.27, [377.9, 283.1], 1686.84, 1350.45, [120.3, 60.3, 161.3], [120.84, 60.84, 162.38]],
    ['white-250g', 0.35, [377.9, 283], 1686.62, 1348.16, [120.2, 60.2, 160.85], [120.9, 60.9, 162.25]],
    ['white-300g', 0.42, [377.9, 282.85], 1686.58, 1347.61, [120.1, 60.1, 160.68], [120.94, 60.94, 162.36]],
    ['white-350g', 0.5, [377.9, 282.75], 1686.51, 1347.05, [120, 60, 160.5], [121, 61, 162.5]],
    ['white-400g', 0.55, [377.9, 282.95], 1686.06, 1346.77, [119.9, 59.9, 160.35], [121, 61, 162.55]],
    ['corrugated-n', 1, [377.4, 282.5], 1684.73, 1342.46, [119.6, 59.6, 159.6], [121.6, 61.6, 163.6]],
    ['corrugated-f', 1.2, [377.4, 282.3], 1684.67, 1340.94, [119.6, 59.6, 159.4], [122, 62, 164.2]],
    ['corrugated-e', 1.5, [377.4, 282], 1683.12, 1336.17, [118.6, 58.6, 158.1], [121.6, 61.6, 164.1]],
    ['corrugated-b', 3, [377.4, 280.5], 1674.72, 1321.52, [116.6, 56.6, 155.6], [122.6, 62.6, 167.6]],
];
/** The same panel at other sizes: length, width, board, sheet, cut and crease. */
const SIZES: [number, number, number, [number, number], number, number][] = [
    [160, 60.6, 0.5, [456.7, 287.75], 1926.89, 1498.65],
    [200, 60.6, 0.5, [539.7, 292.75], 2106.06, 1658.65],
    [200, 100, 0.5, [618.5, 357.85], 2523.56, 1816.25],
    [200, 100, 1.5, [618, 357.1], 2520.17, 1805.37],
];

describe('snap lock box back open vs Pacdora 103010', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.06], ['crease', 0.06], ['bleed', 0.5]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(total(lines(r.creasePaths)) - crease, 'crease').toBeCloseTo(0, 0);
        // Pacdora counts 0.3 mm less on its own .dxf already.
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(0.6);
        expect.soft(Object.values(r.sizes!.inner!)).toEqual(inner);
        expect.soft(Object.values(r.sizes!.outer!)).toEqual(outer);
    });

    it.each(SIZES)('at %d × %d mm in %d mm board', (length, width, thickness, [w, h], cut, crease) => {
        const r = generateDieline(box({ length, width, thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(total(lines(r.creasePaths)) - crease, 'crease').toBeCloseTo(0, 0);
        // Pacdora counts 0.3 mm less on its own .dxf already.
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(0.6);
    });

    it('lists the groups, codes and sizes of the Details panel', () => {
        const codes = (p: BoxParams) => flapGroups(p).map((g) => [g.label, ...g.more.map((f) => f.code)]);
        const dust = ['Dust flap', 'AR', 'ATT', 'AX1', 'S', 'NX', 'NY', 'AX', 'AXX', 'AS', 'R', 'OF'];
        const [glue, tuck, bleed] = [['Glue flap', 'GT'], ['Tuck flap and lock', 'E', 'CR', 'CT', 'CX', 'Y1', 'Y2', 'CR1'], ['Bleed']];
        const snap = ['Snap-lock bottom', 'S1', 'K3', 'MT', 'MR'];
        expect(codes(box())).toEqual([glue, tuck, dust, [...snap, 'BR', 'RY', 'M'], bleed]);
        expect(codes(box({ length: 200 }))[3]).toEqual([...snap, 'MR1', 'BR', 'RY', 'M']);
        expect(codes(box({ length: 200, width: 100, thickness: 1.5 }))[3]).toEqual([...snap, 'BR', 'RY', 'M', 'M2', 'K2']);
        const values = (p: BoxParams) => flapGroups(p).map((g) => [g.size, ...g.more.map((f) => f.key)].map((key) => Math.round(resolveFlaps(p)[key] * 100) / 100));
        expect(values(box())).toEqual([[16, 15], [15, 8, 8, 0, 0.5, 0.75, 0.5, 0.5], [38, 9, 13, 0.3, 6, 3, 3, 3.5, 4.5, 3.5, 0.65, 0.5], [16, 0, 16.3, 15, 4, 0.5, 0.3, 60.6], [3]]);
        expect(values(box({ length: 160 })).slice(0, 4)).toEqual([[16, 15], [20, expect.any(Number), expect.any(Number), 0, 0.5, 0.75, 0.5, 0.5], [41, 10, 13, 0.3, 9, 3, 3, 3.5, 4.5, 3.5, 0.65, 0.5], [16, 0, 16.3, 15, 4, 4, 0.5, 0.3, 100]]);
        expect(values(box({ length: 200, width: 100, thickness: 1.5 }))).toEqual([[19, 15], [25, 11, 13, 0, 1.5, 1.5, 1.5, 1.5], [63, 15, 13, 1.5, 9, 3, 3, 4.5, 5.5, 4.5, 1.8, 1.5], [22, 0, 22, 15, 6, 1, 0.7, 101, 51, 50], [5]]);
    });

    it('offers the boards Pacdora does, at its thickness', () => {
        expect(['n', 'f', 'e', 'b'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3]);
        for (const slug of ['corrugated-c', 'corrugated-be', 'corrugated-a', 'kraft-120g']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(editorCatalogueMeasurement(box(), 'auto-bottome-snap-lock-boxes-back-open')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length on the back, width on the side and height on the front', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([120.6, 60.6, 161.6]);
    });

    it('stays whole at other box sizes', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, width, depth] of [[40, 40, 60], [60, 30, 20], [350, 200, 150], [160, 160, 220], [400, 60, 80]]) for (const thickness of [0.2, 0.5, 3]) {
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, `${length} ${width} ${depth} ${thickness}`).not.toMatch(/NaN|Infinity/);
            for (const p of r.panels) {
                const area = Math.abs(p.polygon.reduce((sum, a, i) => { const b = p.polygon[(i + 1) % p.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${p.id} at ${length} ${width} ${depth} ${thickness}`).toBeGreaterThan(1);
            }
        }
    });

    // Read on Pacdora 2026-12-24. It draws these some seconds after the sheet itself.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs.map((d) => Math.round((d.labelMm ?? d.valueMm) * 100) / 100)).toEqual([377.9, 282.75]);
        const tall = specs.filter((d) => d.orientation === 'vertical');
        expect(tall[0].x1, 'its height on the right').toBeGreaterThan(result.overallSize.width);
    });
});
