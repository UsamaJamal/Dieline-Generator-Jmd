import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { buildFoldTree, nodeFoldAngleDeg } from '../three/foldTree';
import reference from './reference/heart-lock-110081.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups } from './flaps';
import { generateDieline, smallestSide } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 110081, Manufacture 230 × 10 × 310 mm in 0.5 mm board. The reference is Hassan's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'heart-lock', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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
    return d.replace(/([MLC])([^MLC]*)/g, (all: string, kind: string, rest: string) => {
        const n = rest.replace('Z', '').trim().split(/\s+/).map(Number);
        const from = at;
        at = n.slice(-2);
        if (kind !== 'C') return all;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * n[i] + 3 * u * t * t * n[2 + i] + t ** 3 * n[4 + i]).join(' ');
        }).join('') + (rest.includes('Z') ? 'Z' : '');
    });
};

const REFERENCE = {
    cut: closed(reference.cut.map(fine)),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed.map(fine)),
};

/**
 * Read from Pacdora's own drawing, 2026-12-29: size, board, thickness, sheet, cut and crease length, the front's top
 * edge, the slot's corner, the heart's top. (The default 10 mm width cannot be typed on Pacdora: its field starts at 10.6.)
 */
const BOARDS: [number[], string, number, number[], number, number, number, number[], number][] = [
    [[230, 10.6, 310], 'art-200g', 0.2, [489.8, 471.2], 2212.014, 2262.8, 140.5, [359.3, 42.1], 186.3],
    [[230, 10.6, 310], 'white-210g', 0.27, [489.8, 471.17], 2213.996, 2261.728, 140.64, [359.16, 41.61], 186.37],
    [[230, 10.6, 310], 'white-300g', 0.42, [489.8, 471.07], 2218.225, 2259.6, 140.94, [358.86, 40.56], 186.52],
    [[230, 10.6, 310], 'white-350g', 0.5, [489.8, 471.05], 2220.459, 2258.54, 141.1, [358.7, 40], 186.6],
    [[230, 10.6, 310], 'white-400g', 0.55, [489.8, 471.3], 2221.303, 2258.116, 141.2, [358.6, 39.65], 186.65],
    [[230, 10.6, 310], 'corrugated-n', 1, [488.8, 471.3], 2232.524, 2250.948, 142.1, [357.2, 36.5], 187.1],
    [[230, 10.6, 310], 'corrugated-e', 1.5, [488.8, 471.3], 2246.982, 2244.796, 143.1, [356.2, 33], 187.6],
    [[230, 10.6, 310], 'corrugated-b', 3, [488.8, 471.3], 2279.99, 2244.4, 144.85, [353.2, 22.5], 189.1],
    [[230, 20, 310], 'corrugated-e', 1.5, [517, 499.5], 2408.18, 2282.396, 152.5, [375, 33], 197],
    [[230, 20, 310], 'corrugated-b', 3, [517, 499.5], 2437.812, 2276, 155, [372, 22.5], 198.5],
    [[230, 60, 310], 'corrugated-e', 1.5, [637, 584.5], 2959.145, 2441.82, 192.5, [455, 33], 237],
    [[230, 60, 310], 'corrugated-b', 3, [637, 584.5], 2994.312, 2432, 195.5, [452, 22.5], 238.5],
    [[230, 60, 310], 'corrugated-c', 4, [637, 584.5], 3016.08, 2426, 197, [450, 15.5], 239.5],
    [[230, 20, 120], 'corrugated-b', 3, [517, 230], 1787.941, 1462, 75.5, [372, 2], 92],
];

describe('tuck end box variations heart-shaped vs Pacdora 110081', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.07], ['crease', 0.01], ['bleed', 0.2]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('at %j mm in %s (%d mm): the board changes the sheet as on Pacdora', ([length, width, depth], stock, thickness, sheet, cut, crease, front, slot, heart) => {
        const p = box({ length, width, depth, thickness });
        expect(boxStock(p, stock)).toBe('on');
        expect.soft(catalogueCaliper(p, stock) ?? thickness).toBeCloseTo(thickness, 2);
        const r = generateDieline(p);
        const panel = (id: string) => r.panels.find((q) => q.id === id)!;
        const hole = panel('lid').holes![0];
        expect.soft(Math.abs(r.overallSize.width - sheet[0]), 'sheet width').toBeLessThan(0.02);
        expect.soft(Math.abs(r.overallSize.height - sheet[1]), 'sheet height').toBeLessThan(0.02);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.03);
        // The dust flaps' outline is worked out, not read: in B and C flute the whole cut is up to 4.4 mm off.
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(thickness > 1.5 ? 4.5 : 0.9);
        expect.soft(Math.min(panel('front').hinge!.a.y, panel('front').hinge!.b.y), 'front').toBeCloseTo(front, 1);
        expect.soft(Math.min(...hole.map((q) => q.x)), 'slot x').toBeCloseTo(slot[0], 1);
        expect.soft(Math.min(...hole.map((q) => q.y)), 'slot y').toBeCloseTo(slot[1], 1);
        expect.soft(panel('heart-1').hinge!.a.y, 'heart').toBeCloseTo(heart, 1);
        const x = closed([r.bleedPath]).flat().map((q) => q.x);
        expect.soft(Math.max(...x) - Math.min(...x), 'bleed').toBeCloseTo(({ 10.6: thickness < 0.8 ? 486.7 : 490.2, 20: 509, 60: 589 })[width]!, 1);
    });

    it('gives the inner and outer size of the Info panel', () => {
        const sizes = (thickness: number, width = 10.6) => { const s = generateDieline(box({ thickness, width })).sizes!; return [Object.values(s.inner!), Object.values(s.outer!)]; };
        expect(sizes(0.5, 10)).toEqual([[229.4, 9.4, 309.4], [230.4, 10.4, 310.4]]);
        expect(sizes(0.27)).toEqual([[229.7, 10.3, 309.7], [230.24, 10.84, 310.24]]);
        expect(sizes(0.5)).toEqual([[229.4, 10, 309.4], [230.4, 11, 310.4]]);
        expect(sizes(1.5)).toEqual([[228, 8.6, 308], [231, 11.6, 311]]);
        expect(sizes(3)).toEqual([[226, 6.6, 306], [232, 12.6, 312]]);
    });

    it('has no Details panel', () => {
        expect(flapGroups(box())).toEqual([]);
    });

    it.each([
        [[230, 10, 310], 'nfeb'], [[230, 30, 310], 'nfeb'], [[230, 40, 310], 'nfeb c be'], [[230, 80, 310], 'nfeb c be'], [[230, 90, 310], 'nfeb c be'],
        [[230, 100, 310], 'nfeb c be a'], [[230, 100, 60], 'nfeb c be a'], [[230, 60, 120], 'nfeb c be'], [[180, 90, 310], 'nfeb c be'], [[160, 60, 310], 'nfeb'], [[120, 60, 200], 'nfeb'], [[120, 20, 200], 'nfeb'],
        [[80, 20, 100], 'nfeb'], [[61, 20, 100], 'nfeb'], [[60, 60, 100], 'nf'], [[50, 20, 100], 'nf'], [[40, 20, 100], ''], [[40, 40, 100], ''], [[35, 20, 100], ''],
    ])('offers the flutes Pacdora does at %j mm', ([length, width, depth], open) => {
        const p = box({ length, width, depth });
        const on = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc'].filter((slug) => boxStock(p, `corrugated-${slug}`) === 'on');
        const want = open.split(' ').flatMap((part, i) => (i ? [part] : [...part]));
        expect(on).toEqual(want);
        expect(boxStock(p, 'white-400g')).toBe(want.length ? 'on' : 'greyed');
        expect(boxStock(p, 'kraft-120g')).toBe('greyed');
        for (const slug of ['white-350g', 'kraft-190g', 'art-200g']) expect(boxStock(p, slug), slug).toBe('on');
    });

    it('starts in 350 g white, 10 mm wide, on the Manufacture size', () => {
        expect(editorCatalogueMeasurement(box(), 'custom-dimensions-tuck-end-box-variations-heart-shaped')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
        expect(smallestSide('heart-lock', 'width')).toBe(10);
        expect(smallestSide('heart-lock', 'length')).toBe(20);
        expect(smallestSide('mailer', 'width')).toBe(20);
    });

    it('marks length, width and height on the back and the overall size round the sheet', () => {
        expect(hasOverallSize(box())).toBe(true);
        expect(buildOverallDimensionSpecs(result).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([488, 469.25]);
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([230, 10, 310]);
    });

    it('stays whole at other box sizes', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, width, depth] of [[60, 20, 40], [100, 10, 60], [400, 100, 400], [120, 120, 60], [300, 40, 100]]) for (const thickness of [0.2, 0.5, 1.5]) {
            const name = `${length} ${width} ${depth} ${thickness}`;
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, name).not.toMatch(/NaN|Infinity/);
            for (const q of r.panels) {
                const area = Math.abs(q.polygon.reduce((sum, a, i) => { const b = q.polygon[(i + 1) % q.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${q.id} ${name}`).toBeGreaterThan(1);
            }
        }
    });

    it('folds as one sheet, the heart turned out while the lid comes down and flat over it at the end', () => {
        for (const p of [0, 0.3, 0.7, 1]) expect(buildAssembly('heart-lock', result, p, 0.5)).toHaveLength(1);
        const nodes = buildFoldTree(result.panels);
        const find = (list: typeof nodes, id: string): (typeof nodes)[number] | undefined => list.reduce<(typeof nodes)[number] | undefined>((hit, n) => hit ?? (n.panel.id === id ? n : find(n.children, id)), undefined);
        const heart = find(nodes, 'heart-1')!;
        expect([0, 0.68, 0.82, 0.95, 1].map((p) => Math.round(nodeFoldAngleDeg(heart, p)) + 0)).toEqual([0, 0, -90, -90, 0]);
    });
});
