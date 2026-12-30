import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { boxStock } from '../three/boxStock';
import reference from './reference/ribbon-tray-120260.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline } from './index';
import { flapGroups, resolveFlaps } from './flaps';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 120260, Manufacture 121 × 123 × 83 mm in 1 mm N flute. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'ribbon-tray', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

/** The reference's curves in lines short enough to compare by a hundredth of a millimetre. */
const fine = (d: string) => {
    let at = [0, 0];
    return d.replace(/([MLCZ])([^MLCZ]*)/g, (all: string, kind: string, rest: string) => {
        if (kind === 'Z') return all;
        const n = rest.trim().split(/[\s,]+/).map(Number);
        const from = at;
        at = n.slice(-2);
        if (kind !== 'C') return all;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * n[i] + 3 * u * t * t * n[2 + i] + t ** 3 * n[4 + i]).join(' ');
        }).join('');
    });
};

const REFERENCE = {
    cut: closed(reference.cut.map(fine)),
    crease: lines(reference.crease),
    bleed: closed(reference.bleed.map(fine)),
};

/**
 * Read from Pacdora's own drawing at the default size, 2026-12-29: board, sheet width and height, crease length, and the
 * Details numbers R and fold offset, NX and NY, R2, inner lid.
 */
const BOARDS: [string, number, number, number, number, number, number, number, number][] = [
    ['white-210g', 0.27, 334.4, 534.58, 1278.8, 0.5, 2, 3, 122.73],
    ['white-300g', 0.42, 334, 534.33, 1278, 0.5, 2, 3, 122.58],
    ['kraft-350g', 0.46, 333.8, 534.24, 1277.6, 0.5, 2, 3, 122.54],
    ['white-350g', 0.5, 333.8, 534.2, 1277.6, 0.5, 2, 3, 122.5],
    ['white-400g', 0.55, 333.6, 534.1, 1278.4, 0.35, 2, 3, 122.45],
    ['corrugated-n', 1, 333, 533.5, 1276, 0.5, 2, 3, 122],
    ['corrugated-f', 1.2, 333, 533.3, 1276, 0.5, 2, 3, 121.8],
    ['corrugated-e', 1.5, 331, 532.5, 1268, 1, 3, 3, 121.5],
    ['corrugated-b', 3, 327, 530, 1236, 2, 5, 5, 120],
];
/** And its cut length, the holes and the window with it. */
const CUTS: Record<string, number> = { 'white-210g': 2211.488, 'white-300g': 2210.188, 'kraft-350g': 2209.608, 'white-350g': 2209.528, 'white-400g': 2209.182, 'corrugated-n': 2206.528, 'corrugated-f': 2206.128, 'corrugated-e': 2197.375, 'corrugated-b': 2233.165 };

describe('tray box with ribbon holes vs Pacdora 120260', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.13], ['crease', 0.01], ['bleed', 0.2]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet and the details as on Pacdora', (stock, thickness, width, height, crease, offset, slit, hole, lid) => {
        expect(boxStock(box(), stock)).toBe('on');
        const p = box({ thickness });
        const r = generateDieline(p);
        expect.soft(r.overallSize.width).toBeCloseTo(width, 2);
        expect.soft(r.overallSize.height).toBeCloseTo(height, 2);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - CUTS[stock] - 60 * Math.PI), 'cut').toBeLessThan(1);
        const x = closed([r.bleedPath]).flat().map((q) => q.x);
        expect.soft(Math.max(...x) - Math.min(...x), 'bleed').toBeCloseTo(width + 10, 1);
        const f = resolveFlaps(p);
        expect.soft([f.dustRelief, f.foldOffset, f.cornerFlap, f.gapWidth, f.gapHeight, f.dust, f.lidFlap, f.holeRadius, f.thumbRadius, f.thumbDepth, f.bleed])
            .toEqual([offset, offset, 48, slit, slit, 24, lid, hole, 40, 12, 5]);
    });

    // C and BE flute have the same drawing; Pacdora offers them and A from 160 and 210 mm on.
    it.each([[3, 452, 530, 1592, 2783.068, 2, 5, 120, 59.5], [4, 450, 528.5, 1584, 2773.217, 2.5, 6, 119, 59], [5, 448, 528, 1576, 2768.922, 3, 6, 119, 58.5]])('in %d mm flute at 210 × 123 × 83 mm', (thickness, width, height, crease, cut, offset, slit, lid, notch) => {
        const p = box({ length: 210, thickness });
        const r = generateDieline(p);
        expect.soft([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100)).toEqual([width, height]);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.02);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut - 80 * Math.PI), 'cut').toBeLessThan(1);
        const f = resolveFlaps(p);
        expect.soft([f.foldOffset, f.gapWidth, f.gapHeight, f.lidFlap, f.cornerFlap, f.dust, f.holeRadius, f.thumbRadius, f.thumbDepth]).toEqual([offset, slit, slit, lid, 84, 42, 5, notch, 21]);
    });

    // The inner lid is not cut by more than a step of the length.
    it.each([[60, 60, 61, 3, 198, 299, 676, 1363.249], [45, 60, 60, 1.2, 181, 298.5, 628, 1246.394], [500, 300, 200, 5, 1088, 1292, 3912, 7153.697]])('at %d × %d × %d mm in %d mm board', (length, width, depth, thickness, across, down, crease, cut) => {
        const r = generateDieline(box({ length, width, depth, thickness }));
        expect([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100)).toEqual([across, down]);
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.02);
        expect(Math.abs(total(closed([r.cutPath])) - cut)).toBeLessThan(1);
    });

    it('has the groups and codes of the Details panel', () => {
        expect(flapGroups(box()).map((g) => [g.label, g.own?.code, ...g.more.map((m) => m.code)].filter(Boolean))).toEqual([
            ['Tray flaps', 'NX', 'R', 'NY'], ['Ribbon slots', 'R2', 'R3', 'SP'], ['Dust flap length'], ['Inner lid length'], ['Fold offset'], ['Bleed'],
        ]);
    });

    it('gives the inner and outer size of the Info panel', () => {
        for (const [thickness, inner, outer] of [
            [0.5, [120.4, 121.4, 81.4], [121.4, 123.4, 83.4]], [1, [120, 121, 80], [122, 124, 84]], [1.5, [119, 119, 78], [122, 124, 84]], [3, [117, 115, 73], [123, 125, 85]],
        ] as const) {
            const s = generateDieline(box({ thickness })).sizes!;
            expect([Object.values(s.inner!), Object.values(s.outer!)], `${thickness} mm`).toEqual([inner, outer]);
        }
    });

    it('offers the materials Pacdora does', () => {
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('greyed');
        for (const slug of ['white-210g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-custom', 'corrugated-n', 'corrugated-b', 'corrugated-custom']) expect(boxStock(box(), slug), slug).toBe('on');
        // The thickest flute on, at sizes read on Pacdora.
        for (const [length, width, depth, last] of [
            [40, 60, 40, 'f'], [41, 41, 41, 'f'], [50, 50, 41, 'f'], [60, 60, 60, 'b'], [60, 40, 40, 'b'], [100, 100, 50, 'b'], [100, 100, 31, 'e'], [121, 123, 31, 'e'], [60, 60, 30, 'b'], [100, 60, 31, 'b'], [60, 123, 31, 'e'],
            [150, 123, 83, 'b'], [160, 123, 83, 'be'], [205, 123, 83, 'be'], [200, 123, 31, 'b'], [210, 60, 83, 'b'], [210, 80, 83, 'be'], [210, 100, 83, 'a'], [210, 123, 30, 'a'], [400, 60, 60, 'b'], [500, 400, 200, 'a'],
        ] as const) {
            const order = ['n', 'f', 'e', 'b', 'c', 'be', 'a'];
            expect(order.filter((flute) => boxStock(box({ length, width, depth }), `corrugated-${flute}`) === 'on').at(-1), `${length} × ${width} × ${depth}`).toBe(last);
        }
        for (const flute of ['n', 'f', 'e']) expect(boxStock(box({ length: 35, width: 60, depth: 60 }), `corrugated-${flute}`)).toBe('greyed');
        expect(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b'].map((slug) => catalogueCaliper(box(), slug))).toEqual([1, 1.2, 1.5, 3]);
        expect(editorCatalogueMeasurement(box(), 'custom-dimensions-tray-boxes-ribbon-holes')?.material).toBe('corrugated-n');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks the overall size, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = (p: BoxParams) => buildOverallDimensionSpecs(generateDieline(p));
        expect(specs(box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([333, 533.5]);
    });

    it('marks length and width on the floor and height on the back wall', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box({ length: 150, width: 120 })).length).toBe(3);
        expect(pickBasicDimensions(result, 'outside', box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([121, 123, 83]);
    });

    it('stays whole at other box sizes', () => {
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
        for (const [length, width, depth] of [[50, 40, 30], [300, 200, 150], [300, 50, 50], [200, 200, 40]]) for (const thickness of [0.2, 0.5, 1, 3]) whole(box({ length, width, depth, thickness }), `${length} ${width} ${depth} ${thickness}`);
    });

    it('closes into the box, the inner lid under the outer one', () => {
        const [piece] = buildAssembly('ribbon-tray', result, 1, 1);
        const b = foldedBounds(piece.result.panels, 1, piece.orientation);
        expect([b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map(Math.round)).toEqual([121, 83, 123]);
    });
});
