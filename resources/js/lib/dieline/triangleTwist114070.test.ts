import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { boxStock } from '../three/boxStock';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import reference from './reference/triangle-twist-114070.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups } from './flaps';
import { generateDieline, validateParams } from './index';
import { hasOverallSize, withSquareFloor } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 114070, Manufacture 120.6 × 120.6 × 120.6 mm in 350 g white. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'triangle-twist', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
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

const REFERENCE = {
    cut: closed(reference.cut),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed),
};

/** Pacdora's Info panel at the default size, read 2026-12-24: board, sheet height, cut, crease, inner and outer size. */
const BOARDS: [string, number, number, number, number, number[], number[]][] = [
    ['art-200g', 0.2, 336.53, 2736.6, 2565.12, [120.4, 120.4, 120.2], [120.8, 120.8, 121.2]],
    ['white-210g', 0.27, 336.38, 2735.6, 2564.45, [120.3, 120.3, 120.03], [120.84, 120.84, 121.38]],
    ['white-250g', 0.35, 336.22, 2734.52, 2563.7, [120.2, 120.2, 119.85], [120.9, 120.9, 121.6]],
    ['white-300g', 0.42, 336.07, 2733.63, 2563.05, [120.1, 120.1, 119.68], [120.94, 120.94, 121.78]],
    ['white-350g', 0.5, 335.9, 2732.51, 2562.3, [120, 120, 119.5], [121, 121, 122]],
    ['white-400g', 0.55, 335.45, 2728.42, 2565.05, [119.9, 119.9, 119.35], [121, 121, 122.1]],
    ['corrugated-n', 1, 334.18, 2719.03, 2564.13, [119.6, 119.6, 118.6], [121.6, 121.6, 123.6]],
    ['corrugated-f', 1.2, 333.76, 2716.46, 2562.32, [119.6, 119.6, 118.4], [122, 122, 124.4]],
    ['corrugated-e', 1.5, 332.81, 2709.36, 2560.66, [118.6, 118.6, 117.1], [121.6, 121.6, 124.6]],
    ['corrugated-b', 3, 328.43, 2682.38, 2546.27, [116.6, 116.6, 113.6], [122.6, 122.6, 128.6]],
];
/** The same panel at other sizes: side, height, board, sheet, cut and crease. */
const SIZES: [number, number, number, [number, number] | null, number, number][] = [
    [160, 120.6, 0.5, [745, 406.41], 3558.66, 3132.68],
    [160, 160, 0.5, null, 3630.59, 3405.99],
    [80, 80, 0.5, null, 1820.63, 1697.6],
    [200, 100, 0.5, null, 4378.67, 3600.71],
    [80, 80, 3, [376, 217.83], 1788.83, 1682.5],
    [200, 100, 3, [945, 445], 4299.34, 3565.48],
];

describe('carton with triangle walls vs Pacdora 114070', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra.
    it.each([['cut', 0.06], ['crease', 0.06], ['bleed', 0.5]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
    });

    it.each(BOARDS)('in %s (%d mm): the board changes the sheet as on Pacdora', (stock, thickness, h, cut, crease, inner, outer) => {
        expect(boxStock(box(), stock)).toBe('on');
        const r = generateDieline(box({ thickness }));
        expect.soft(r.editorWidth).toBeCloseTo(558.7, 2);
        expect.soft(Math.abs((r.editorHeight?.labelMm ?? r.overallSize.height) - h), 'height').toBeLessThan(0.011);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.1);
        // Pacdora counts 0.35 mm less on its own .ai already.
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(1.1);
        expect.soft(Object.values(r.sizes!.inner!)).toEqual(inner);
        expect.soft(Object.values(r.sizes!.outer!)).toEqual(outer);
    });

    // [board mm, bleed width, height, length], read from Pacdora's drawing on 2026-12-28: 3 mm round paper, 5 mm round every flute.
    it.each([
        [0.5, 565.28, 341.91, null], [1, 569.95, 344.2, 2280.29], [1.2, 570.2, 343.81, 2277.55], [1.5, 570.57, 342.86, 2277.76], [3, 572.36, 338.53, 2266.79],
    ])('has the bleed of Pacdora in %d mm board', (thickness, width, height, length) => {
        const r = generateDieline(box({ thickness }));
        const points = closed([r.bleedPath]).flat();
        const extent = (axis: 'x' | 'y') => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
        expect.soft(Math.abs(extent('x') - width)).toBeLessThan(0.02);
        expect.soft(Math.abs(extent('y') - height)).toBeLessThan(0.02);
        if (length) expect.soft(Math.abs(total(closed([r.bleedPath])) - length)).toBeLessThan(0.1);
    });

    // [side, height, board mm, cut width, height, length, crease length, bleed width, height, length], read 2026-12-28 in C, BE and A flute.
    it.each([
        [219, 109.5, 4, 1037.71, 482.02, 4663.65, 3902.78, 1048.54, 492.15, 3984.04],
        [215, 107.5, 4, 1019.53, 473.14, 4581.24, 3827.08, 1030.36, 483.26, 3911.99],
        [219, 109.5, 5, 1039.28, 476.76, 4632.67, 3884.57, 1050.31, 486.91, 3961.87],
        [200, 120.6, 3, 949.96, 465.6, 4333.3, 3687.44, 960.59, 475.7, 3696.19],
    ])('at %d mm, %d mm high in %d mm flute', (side, depth, thickness, w, h, cut, crease, bleedW, bleedH, bleed) => {
        const r = generateDieline(box({ length: side, width: side, depth, thickness }));
        const size = (drawn: Line[]) => (['x', 'y'] as const).map((axis) => Math.max(...drawn.flat().map((p) => p[axis])) - Math.min(...drawn.flat().map((p) => p[axis])));
        const [c, b] = [closed([r.cutPath]), closed([r.bleedPath])];
        for (const [ours, theirs] of [[size(c), [w, h]], [size(b), [bleedW, bleedH]]]) for (const i of [0, 1]) expect.soft(Math.abs(ours[i] - theirs[i])).toBeLessThan(0.02);
        expect.soft(Math.abs(total(c) - cut), 'cut').toBeLessThan(0.6);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.1);
        expect.soft(Math.abs(total(b) - bleed), 'bleed').toBeLessThan(0.2);
    });

    // Pacdora's corrugated menu at each side, read 2026-12-28: it does not depend on the height.
    it.each([
        ['', [31, 40]], ['n f', [41, 45, 50, 60]], ['n f e b', [61, 65, 70, 80, 120.6, 140, 160]],
        ['n f e b c be', [161, 165, 170, 180, 200, 210]], ['n f e b c be a', [212, 215, 219, 225, 250, 400]],
    ] as [string, number[]][])('offers the flutes [%s] of Pacdora at the sides %j', (flutes, sides) => {
        for (const side of sides) for (const [unit, k] of [['mm', 1], ['in', 25.4]] as const) {
            const p = box({ unit, length: side / k, width: side / k, depth: side / k });
            expect(['n', 'f', 'e', 'b', 'c', 'be', 'a'].filter((slug) => boxStock(p, `corrugated-${slug}`) === 'on').join(' '), `${side} ${unit}`).toBe(flutes);
            expect(boxStock(p, 'corrugated-custom')).toBe(flutes ? 'on' : 'greyed');
            expect(boxStock(p, 'white-400g')).toBe(side > 40 ? 'on' : 'greyed');
        }
    });

    it.each(SIZES)('at %d mm, %d mm high in %d mm board', (side, depth, thickness, sheet, cut, crease) => {
        const r = generateDieline(box({ length: side, width: side, depth, thickness }));
        if (sheet) {
            expect.soft(Math.abs(r.editorWidth! - sheet[0]), 'width').toBeLessThan(0.011);
            expect.soft(Math.abs((r.editorHeight?.labelMm ?? r.overallSize.height) - sheet[1]), 'height').toBeLessThan(0.011);
        }
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(0.1);
        expect.soft(Math.abs(total(closed([r.cutPath])) - cut), 'cut').toBeLessThan(2);
    });

    it('closes: floor and top level, corners meeting, handles upright', () => {
        for (const [side, depth, thickness] of [[120.6, 120.6, 0.5], [200, 100, 3], [80, 60, 1.5]]) {
            const { panels } = generateDieline(box({ length: side, width: side, depth, thickness }));
            const roots = buildFoldTree(panels);
            const id = (name: string) => panels.find((p) => p.id === name)!;
            const at = (progress: number) => {
                const m = panelMatrices(roots, progress);
                return (name: string, p: Pt) => toWorld(p).applyMatrix4(m.get(name)!);
            };
            const place = at(1);
            const normal = (name: string) => {
                const [a, b, c] = [id(name).hinge!.a, id(name).hinge!.b, id(name).polygon.find((q) => toSegment(q, id(name).hinge!.a, id(name).hinge!.b) > 10)!].map((p) => place(name, p));
                return b.clone().sub(a).cross(c.clone().sub(a)).normalize();
            };
            const up = normal('bottom-left');
            for (const name of ['bottom-right', 'bottom-side-left', 'bottom-side-right', 'top-left', 'top-right', 'top-side-left', 'top-side-right']) expect(Math.abs(normal(name).dot(up)), name).toBeCloseTo(1, 4);
            for (const name of ['handle-left', 'handle-right']) expect(Math.abs(normal(name).dot(up)), name).toBeLessThan(0.22);
            // The glued seam: the last wall's free edge lands on the first one's.
            const [first, last] = [id('glue').hinge!, id('wall-down-4').polygon];
            const free = [Math.max(...last.map((p) => p.x)), Math.min(...last.map((p) => p.y))];
            expect(place('wall-down-4', { x: free[0], y: free[1] }).distanceTo(place('wall-up-1', [first.a, first.b].sort((a, b) => a.y - b.y)[0]))).toBeLessThan(0.05);
            // Web and strip are one sheet: their crease stays shut all the way.
            const crease = id('web-middle').creases![0];
            for (let p = 0; p <= 1; p += 0.05) {
                const now = at(p);
                for (const q of [crease.a, crease.b]) expect(now('web-middle', q).distanceTo(now('handle-right', q)), `${side} at ${p.toFixed(2)}`).toBeLessThan(0.6);
            }
            expect(new Vector3().distanceTo(up)).toBeCloseTo(1, 5);
        }
    });

    it('has no Details panel, as on Pacdora, and offers the same boards at the same thickness', () => {
        expect(flapGroups(box())).toEqual([]);
        expect(['n', 'f', 'e', 'b'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3]);
        for (const slug of ['corrugated-c', 'corrugated-be', 'corrugated-a', 'kraft-120g']) expect(boxStock(box(), slug), slug).toBe('greyed');
        expect(editorCatalogueMeasurement(box(), 'tuck-end-box-variations-triangle')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('keeps a square floor, and a height between half its side and its side', () => {
        expect(withSquareFloor(box(), { length: 200 })).toEqual({ length: 200, width: 200, depth: 120.6 });
        expect(withSquareFloor(box(), { width: 80 })).toEqual({ length: 80, width: 80, depth: 80 });
        expect(withSquareFloor(box(), { depth: 20 })).toEqual({ length: 120.6, width: 120.6, depth: 60.3 });
        expect(validateParams(box())).toEqual([]);
        expect(validateParams(box({ depth: 150 }))).toHaveLength(1);
    });

    it('marks length on the first wall and height beside the third', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([120.6, 120.6]);
    });

    it('stays whole at other box sizes', () => {
        const ids = new Set(result.panels.map((p) => p.id));
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, depth] of [[40, 40], [60, 30], [350, 200], [600, 600]]) for (const thickness of [0.2, 0.5, 3]) {
            const r = generateDieline(box({ length, width: length, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, `${length} ${depth} ${thickness}`).not.toMatch(/NaN|Infinity/);
            for (const p of r.panels) {
                const area = Math.abs(p.polygon.reduce((sum, a, i) => { const b = p.polygon[(i + 1) % p.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${p.id} at ${length} ${depth} ${thickness}`).toBeGreaterThan(1);
            }
        }
    });

    // Read on Pacdora 2026-12-24. It draws these some seconds after the sheet itself.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs.map((d) => Math.round((d.labelMm ?? d.valueMm) * 100) / 100)).toEqual([558.7, 335.9]);
        const tall = specs.filter((d) => d.orientation === 'vertical');
        expect(tall[0].x1, 'its height on the right').toBeGreaterThan(result.overallSize.width);
    });
});
