import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { useEditorStore } from '@/store/useEditorStore';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { dielineToDxf } from '../export/dxf';
import { bounds, generateDieline } from './index';
import { polygonDetails } from './constructionFlaps';

// See docs/pacdora-reverse-engineering/polygon-112700-113010.md. The editor
// rounds its sheet labels to 0.01 mm. Compare those separately from the scores.
const manufacture = (sides: 6 | 8, thickness: number): BoxParams => ({
    style: 'polygon', length: 120.6, width: 120.6, depth: 161.6, thickness,
    construction: 'folding', unit: 'mm', options: { sides },
});

const stocks = [
    ['white-350g', 0.5, 737.6, 607.87, 980.3, 772.41],
    ['corrugated-n', 1, 735.6, 607.37, 979.8, 771.91],
    ['corrugated-f', 1.2, 735.6, 606.97, 979.8, 771.51],
    ['corrugated-e', 1.5, 735.6, 606.37, 979.8, 770.91],
    ['corrugated-b', 3, 735.6, 603.37, 979.8, 767.91],
] as const;

// Signed-in rendered dimensions in mm, 2026-12-21. F is the wall carrying
// both lids, called wall-0 in the local fold tree.
const paper = [
    // stock, t, 112700 height, 113010 height, 113010 top tuck left shoulder
    ['art-200g', .20, 608.77065, 773.30831, 378.00],
    ['art-350g', .32, 608.37065, 772.90831, 378.12],
    ['kraft-190g', .26, 608.57065, 773.10831, 378.06],
    ['kraft-250g', .33, 608.37065, 772.90831, 378.13],
    ['kraft-350g', .46, 607.97065, 772.50831, 378.26],
    ['white-210g', .27, 608.57065, 773.10831, 378.07],
    ['white-250g', .35, 608.37065, 772.90831, 378.15],
    ['white-300g', .42, 608.07065, 772.60831, 378.22],
    ['white-350g', .50, 607.87065, 772.40831, 378.30],
    ['white-400g', .55, 608.27065, 772.80831, 378.35],
] as const;

describe('112700 and 113010 paper stocks at the measured Manufacture setting', () => {
    for (const sides of [6, 8] as const) {
        it.each(paper)(sides + ' sides on %s paper', (stock, t, h6, h8, shoulder) => {
            const params = manufacture(sides, .5);
            const state = useEditorStore.getState();
            state.loadDesign({ ...state.design, source: { kind: 'parametric', params }, material: 'white-350g' });
            state.setMaterial(stock, t);
            const { source, material } = useEditorStore.getState().design;
            expect(material).toBe(stock);
            if (source.kind !== 'parametric') throw Error('Expected polygon source');
            expect(source.params).toMatchObject(manufacture(sides, t));
            const result = generateDieline(source.params);
            const height = sides === 6 ? h6 : h8;
            expect(result.overallSize.width).toBe(sides === 6 ? 737.6 : 980.3);
            expect(result.overallSize.height).toBeCloseTo(height, 3);
            const panel = (id: string) => result.panels.find(p => p.id === id)!;
            const face = bounds([panel('wall-0').polygon]);
            expect(face.minX).toBe(sides === 6 ? 376.8 : 377.8);
            expect(face.minY).toBeCloseTo((height - 161.6) / 2, 3);
            expect(face.width).toBeCloseTo(120.6, 4);
            expect(face.height).toBeCloseTo(161.6, 4);
            const left = bounds([panel(sides === 6 ? 'wall-3' : 'wall-5').polygon]);
            const step = t !== .2 ? .5 : sides === 6 ? 0 : .2;
            expect(left.minY - face.minY).toBeCloseTo(step, 3);
            expect(left.height).toBeCloseTo(161.6 - 2 * step, 3);
            const startingX = shoulder - (sides === 6 ? 1 : 0);
            const tuck = panel('top-tuck');
            expect(bounds([tuck.polygon]).minX).toBe(startingX);
            const start = tuck.polygon.find(p => p.x === startingX && p.y > 8)!;
            expect(start.y).toBeCloseTo((h6 - 161.6) / 2 - 120.6 * Math.sqrt(3), 3);
            const tree = buildFoldTree(result.panels);
            for (const progress of [0, .5, 1]) {
                for (const matrix of panelMatrices(tree, progress).values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
            }
        });
    }

    it('keeps the 112700 Art 200 wall strip full height with a 60 mm dust flap', () => {
        const net = generateDieline(manufacture(6, .20));
        const walls = net.panels.filter(p => p.id.startsWith('wall-')).map(p => bounds([p.polygon]));
        expect(walls.map(w => w.minX)).toEqual([16, 136.6, 256.7, 376.8, 497.4, 617.5]);
        for (const wall of walls) expect(wall.height).toBeCloseTo(161.6, 4);
        const panel = (id: string) => net.panels.find(p => p.id === id)!;
        expect(panel('top-dust-4').polygon).toEqual([
            { x: 136.6, y: 223.585 }, { x: 171.241, y: 163.585 },
            { x: 222.059, y: 163.585 }, { x: 256.7, y: 223.585 },
        ]);
        expect(panel('glue').polygon).toContainEqual({ x: 0, y: 227.873 });
        expect(panel('top-tuck').polygon).toContainEqual({ x: 377, y: 14.7 });
        expect(panel('top-tuck').polygon).toContainEqual({ x: 384.6, y: 14.7 });
    });

    it('keeps the measured Art 200 wall radii and glue position on 113010', () => {
        const net = generateDieline(manufacture(8, .2));
        const wall = net.panels.find(p => p.id === 'wall-5')!;
        expect(wall.polygon).toContainEqual({ x: 136.5, y: 306.054 });
        expect(wall.polygon).toContainEqual({ x: 136.6, y: 306.154 });
        expect(wall.polygon).toContainEqual({ x: 136.6, y: 467.154 });
        expect(wall.polygon).toContainEqual({ x: 136.5, y: 467.254 });
        const glue = net.panels.find(p => p.id === 'glue')!;
        expect(glue.polygon).toContainEqual({ x: 0, y: 310.541 });
        expect(glue.hinge).toEqual({ a: { x: 16, y: 306.254 }, b: { x: 16, y: 467.054 } });
    });

    it('preserves custom settings and unmeasured calipers', () => {
        const art = manufacture(6, .2);
        expect(polygonDetails({ ...art, flapSizes: { lockOffset: .64 } }).lockOffset.value).toBe(.64);
        expect(polygonDetails({ ...art, options: { sides: 6, window: true } }).lockOffset.value).toBe(.75);
        // Parametric sizes keep the stock setback (2026-12-30 sweep); a
        // caliper between grades follows the custom-thickness formula,
        // 1.5t on a 0.05 grid, so 0.21 mm still reads a 0.30 setback.
        expect(polygonDetails({ ...art, length: 120.61 }).lockOffset.value).toBe(.3);
        expect(polygonDetails({ ...art, thickness: .21 }).lockOffset.value).toBe(.3);
    });
});

for (const sides of [6, 8] as const) {
    describe(sides === 6 ? '112700' : '113010', () => {
        it.each(stocks)('uses the measured Manufacture sheet size for %s', (stock, t, w6, h6, w8, h8) => {
            const state = useEditorStore.getState();
            const params = manufacture(sides, .5);
            state.loadDesign({ ...state.design, source: { kind: 'parametric', params }, material: 'white-350g' });
            state.setMaterial(stock, t);
            const { source, material } = useEditorStore.getState().design;
            expect(material).toBe(stock);
            if (source.kind !== 'parametric') throw Error('Expected polygon source');
            expect(source.params).toMatchObject(manufacture(sides, t));
            const result = generateDieline(source.params);
            expect(result.overallSize.width).toBeCloseTo(sides === 6 ? w6 : w8, 2);
            expect(result.overallSize.height).toBeCloseTo(sides === 6 ? h6 : h8, 2);
            expect(result.creasePaths).toHaveLength(sides === 6 ? 18 : 24);
            expect(result.cutPath).not.toMatch(/NaN|Infinity/);
            const tree = buildFoldTree(result.panels);
            for (const progress of [0, .5, 1]) {
                for (const matrix of panelMatrices(tree, progress).values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
            }
        });

        it('regenerates actual cuts, scores, DXF and foldable faces on a flute change', () => {
            const n = generateDieline(manufacture(sides, 1)), b = generateDieline(manufacture(sides, 3));
            expect(n.cutPath).not.toBe(b.cutPath);
            expect(n.creasePaths).not.toEqual(b.creasePaths);
            expect(n.panels).not.toEqual(b.panels);
            expect(dielineToDxf(n)).not.toEqual(dielineToDxf(b));
        });
    });
}

// Visible score lines, top-left origin, from the 113010 editor SVG on 2026-12-21.
// Keep the independently measured endpoints even where they differ by only a caliper.
const nFlute = [
    [16,307.15416,16,464.75416], [136.6,306.65416,136.6,465.25416], [257.2,306.65416,257.2,465.25416],
    [377.8,306.15416,377.8,465.75416], [498.4,465.75416,498.4,306.65416], [619,465.25416,619,306.65416],
    [739.6,465.25416,739.6,306.65416], [860.2,465.25416,860.2,306.65416],
    [498.4,305.15416,377.8,305.15416], [293.52292,211.87708,293.52292,107.27708], [385.8,15,490.4,15],
    [582.67708,107.27708,582.67708,211.87708], [377.8,466.75416,498.4,466.75416],
    [582.67708,560.03123,582.67708,664.63123], [293.52292,664.63123,293.52292,560.03123], [490.4,756.90831,385.8,756.90831],
    [136.1,306.15416,16,306.15416], [376.8,306.15416,257.7,306.15416], [618.5,306.15416,499.4,306.15416],
    [859.7,306.15416,740.1,306.15416], [16,465.75416,136.1,465.75416], [257.7,465.75416,376.8,465.75416],
    [499.4,465.75416,618.5,465.75416], [740.1,465.75416,859.7,465.75416],
];
const bFlute = [
    [16,309.15416,16,458.75416], [136.6,307.65416,136.6,460.25416], [257.2,307.65416,257.2,460.25416],
    [377.8,306.15416,377.8,461.75416], [498.4,461.75416,498.4,307.65416], [619,460.25416,619,307.65416],
    [739.6,460.25416,739.6,307.65416], [860.2,460.25416,860.2,307.65416],
    [498.4,303.15416,377.8,303.15416], [295.52292,209.87708,295.52292,105.27708], [385.8,15,490.4,15],
    [580.67708,105.27708,580.67708,209.87708], [377.8,464.75416,498.4,464.75416],
    [580.67708,558.03123,580.67708,662.63123], [295.52292,662.63123,295.52292,558.03123], [490.4,752.90831,385.8,752.90831],
    [135.1,306.15416,16,306.15416], [374.8,306.15416,258.7,306.15416], [617.5,306.15416,501.4,306.15416],
    [858.7,306.15416,741.1,306.15416], [16,461.75416,135.1,461.75416], [258.7,461.75416,374.8,461.75416],
    [501.4,461.75416,617.5,461.75416], [741.1,461.75416,858.7,461.75416],
];
it.each([[1, nFlute], [3, bFlute]] as const)('113010 matches every %s mm crease endpoint', (t, expected) => {
    const canonical = ([x, y, x2, y2]: number[]) =>
        (x > x2 || (x === x2 && y > y2) ? [x2, y2, x, y] : [x, y, x2, y2]).map(n => n.toFixed(3)).join(',');
    const { creasePaths } = generateDieline(manufacture(8, t));
    const actual = creasePaths.map(path => canonical(path.match(/-?[\d.]+/g)!.map(Number)));
    expect(actual.sort()).toEqual(expected.map(canonical).sort());
});
