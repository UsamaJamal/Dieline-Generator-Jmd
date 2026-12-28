import { describe, expect, it } from 'vitest';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import reference from './reference/four-fold-lid-160170.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 160170, Manufacture 201.6 × 201.6 × 50.6 mm in 0.5 mm board. The reference is Hassan's own .dxf. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'four-fold-lid-base', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
    ['art-200g', 0.2, [923.8, 460.6], 4479.64, 5938.53, [201, 201, 50.4], [206.8, 206.8, 53.8]],
    ['kraft-190g', 0.26, [923.44, 460.48], 4478.11, 5933.49, [200.78, 200.78, 50.3], [206.82, 206.82, 53.82]],
    ['white-210g', 0.27, [923.38, 460.46], 4477.75, 5932.65, [200.76, 200.76, 50.3], [206.84, 206.84, 53.84]],
    ['art-350g', 0.32, [923.08, 460.36], 4476.59, 5928.45, [200.56, 200.56, 50.2], [206.84, 206.84, 53.84]],
    ['kraft-250g', 0.33, [923.02, 460.34], 4476.3, 5927.61, [200.54, 200.54, 50.2], [206.86, 206.86, 53.86]],
    ['white-250g', 0.35, [922.9, 460.3], 4475.8, 5926.33, [200.5, 200.5, 50.2], [206.9, 206.9, 53.9]],
    ['white-300g', 0.42, [922.48, 460.16], 4474.11, 5922.13, [200.26, 200.26, 50.1], [206.94, 206.94, 53.94]],
    ['kraft-350g', 0.46, [922.24, 460.08], 4473.19, 5919.73, [200.08, 200.08, 50], [206.92, 206.92, 53.92]],
    ['white-350g', 0.5, [922, 460], 4472.22, 5917.33, [200, 200, 50], [207, 207, 54]],
];
/** The same panel at other sizes in 0.5 mm board: length, width, height, sheet, cut and crease. */
const SIZES: [number, number, number, [number, number], number, number][] = [
    [300, 201.6, 50.6, [1118.8, 460], 4865.82, 7098.13],
    [300, 201.6, 80, [1354, 577.6], 5760.51, 7709.91],
    [300, 120, 80, [1344, 496], 4971.41, 6730.71],
];

describe('box with lid and four fold corners vs Pacdora 160170', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.02], ['crease', 0.01], ['bleed', 0.1]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, [w, h], cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(total(lines(r.creasePaths)) - crease, 'crease').toBeCloseTo(0, 1);
        // Pacdora counts 0.38 mm less on its own .dxf already.
        expect.soft(Math.abs(total(closed([r.cutPath])) - 0.38 - cut), 'cut').toBeLessThan(0.25);
        expect.soft(Object.values(r.sizes!.inner!)).toEqual(inner);
        expect.soft(Object.values(r.sizes!.outer!)).toEqual(outer);
    });

    it.each(SIZES)('at %d × %d × %d mm', (length, width, depth, [w, h], cut, crease) => {
        const r = generateDieline(box({ length, width, depth }));
        expect.soft(r.overallSize.width).toBeCloseTo(w, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(h, 2);
        expect.soft(total(lines(r.creasePaths)) - crease, 'crease').toBeCloseTo(0, 1);
        expect.soft(Math.abs(total(closed([r.cutPath])) - 0.38 - cut), 'cut').toBeLessThan(0.25);
    });

    it('lists the groups, codes and sizes of the Details panel', () => {
        const groups = (p: BoxParams) => flapGroups(p).map((g) => [g.label, g.size, ...g.more.flatMap((f) => [f.code, f.key])]);
        const values = (p: BoxParams) => flapGroups(p).map((g) => [g.size, ...g.more.map((f) => f.key)].map((key) => Math.round(resolveFlaps(p)[key] * 100) / 100));
        expect(groups(box()).map(([label, , ...rest]) => [label, ...rest.filter((_, i) => i % 2 === 0)])).toEqual([
            ['Support tabs', 'CX', 'CT'], ['Lid', 'TR', 'X'], ['Lid inner flaps', 'TWR'], ['Tray corner flap length'], ['Shared tray and lid slot width'],
            ['Lid fold-in tuck flap length'], ['Fold-root chamfer relief'], ['Side panel slope angle'], ['Part spacing'], ['Bleed'],
        ]);
        expect(values(box())).toEqual([[20, 1, 15], [53.6, 0.5, 1], [69, 8], [67], [2], [20], [0.5], [10], [20], [3]]);
        expect(values(box({ thickness: 0.2 }))).toEqual([[20, 0.6, 15], [53.6, 0.2, 0.4], [69, 8], [67], [2], [20], [0.2], [10], [20], [3]]);
        expect(values(box({ thickness: 0.27 })).slice(0, 2)).toEqual([[20, 0.81, 15], [53.6, 0.27, 0.54]]);
        const fields = flapFields(box({ thickness: 0.27 }));
        expect([fields.tabStep.value, fields.slotRadius.value, fields.tuckGap.value, fields.foldOffset.value, fields.backAngle.unit]).toEqual([0.81, 0.27, 0.54, 0.27, '°']);
        expect(values(box({ length: 300, width: 120, depth: 80 }))).toEqual([[15, 1, 15], [83, 0.5, 1], [42, 12], [40], [2], [20], [0.5], [10], [20], [3]]);
    });

    it('offers the papers Pacdora does and no flute', () => {
        for (const slug of ['white-400g', 'kraft-120g', 'corrugated-n', 'corrugated-e', 'corrugated-a', 'corrugated-custom']) expect(boxStock(box(), slug), slug).toBe('greyed');
        for (const slug of ['white-custom', 'kraft-custom', 'art-custom']) expect(boxStock(box(), slug), slug).toBe('on');
        expect(editorCatalogueMeasurement(box(), 'boxes-with-lid-four-folds')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks length and width on the base and height on the wall above it', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box({ length: 300, width: 120 })).length).toBe(3);
        expect(pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([201.6, 201.6, 50.6]);
    });

    it('has a place on the drawing for every size of the Details panel', () => {
        const places = boxFlapPlaces(result, box(), 5, () => 4);
        const b = result.overallSize;
        for (const key of flapGroups(box()).flatMap((g) => [g.size, ...g.more.map((f) => f.key)])) {
            const place = places[key]?.();
            expect(place, key).toBeTruthy();
            expect(place!.at.x > -30 && place!.at.x < b.width + 30 && place!.at.y > -30 && place!.at.y < b.height + 30, key).toBe(true);
        }
    });

    it('stays whole at other box sizes and at the ends of every Details size', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        const whole = (p: BoxParams, name: string) => {
            const r = generateDieline(p);
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, name).not.toMatch(/NaN|Infinity/);
            for (const q of r.panels) {
                const area = Math.abs(q.polygon.reduce((sum, a, i) => { const b = q.polygon[(i + 1) % q.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${q.id} ${name}`).toBeGreaterThan(1);
            }
        };
        for (const [length, width, depth] of [[50, 50, 20], [80, 60, 60], [350, 200, 150], [160, 160, 30], [400, 60, 40]]) for (const thickness of [0.2, 0.5]) whole(box({ length, width, depth, thickness }), `${length} ${width} ${depth} ${thickness}`);
        for (const [key, f] of Object.entries(flapFields(box()))) for (const v of [f.min, f.max]) whole(box({ flapSizes: { [key]: v } }), `${key} ${v}`);
    });

    it('closes the lid over the base', () => {
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('four-fold-lid-base', result, p, 0.5).map((piece) => piece.key)).toEqual(['base', 'lid']);
    });

    // Read on Pacdora 2026-12-24. It draws these some seconds after the sheet itself.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs.map((d) => Math.round((d.labelMm ?? d.valueMm) * 100) / 100)).toEqual([442, 443, 460, 460]);
        const tall = specs.filter((d) => d.orientation === 'vertical');
        expect(tall.map((d) => (d.x1 < 0 ? 'left' : d.x1 > result.overallSize.width ? 'right' : 'between'))).toEqual(['left', 'right']);
    });
});
