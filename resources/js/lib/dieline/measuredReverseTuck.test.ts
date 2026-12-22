import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { bounds } from './geometry';
import { generateDieline, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';

const slug = 'reverse-tuck';
const fresh = newBoxParams(catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params);
const sample = (stock: string, t: number) => drawingForMaterial({ ...fresh, thickness: t }, stock);
it.for([
    ['art-200g', 0.2, 309.4, 74.7, 74.7, 136, 195.9],
    ['art-350g', 0.32, 309, 74.5, 74.5, 136, 195.8],
    ['white-210g', 0.27, 309.2, 74.6, 74.6, 136, 195.85],
    ['white-250g', 0.35, 309.35, 74.5, 74.85, 136.732843, 195.8],
    ['white-300g', 0.42, 309.12, 74.35, 74.77, 136.905106, 195.75],
    ['white-400g', 0.55, 309.45, 74.45, 75, 136.99641, 195.45],
    ['white-350g', 0.5, 309, 74.25, 74.75, 137.065331, 195.7],
    ['kraft-190g', 0.26, 309.2, 74.6, 74.6, 136, 195.85],
    ['kraft-250g', 0.33, 309, 74.5, 74.5, 136, 195.8],
    ['kraft-350g', 0.46, 309.06, 74.3, 74.76, 136.985227, 195.7],
] as const)('100010 %s compares paper folds, slits and 3 mm contour', ([stock, t, height, back, front, dust, edge]) => {
    const r = generateDieline(sample(stock, t));
    expect(r.overallSize).toEqual({ width: 375.5, height });
    const cut = svgPathToPolylines(r.cutPath);
    expect(cut).toHaveLength(5);
    expect(cut[0].closed).toBe(true);
    expect(cut.slice(1).every((c) => !c.closed)).toBe(true);
    expect(r.creasePaths).toHaveLength(12);
    const face = (id: string) => r.panels.find((p) => p.id === id)!;
    expect(face('top-lid').hinge!.a.y).toBeCloseTo(back, 5);
    expect(face('front').polygon[0].y).toBeCloseTo(front, 5);
    expect(face('top-dust-1').hinge!.a.x).toBeCloseTo(dust, 5);
    expect(face('top-dust-1').hinge!.b.x).toBeCloseTo(edge, 5);
    expect(face('bottom-tuck').hinge!.a.y).toBeCloseTo(height - 15, 5);
    const outline = bounds(svgPathToPolylines(r.bleedPath).map((l) => l.pts));
    expect(outline.minX).toBeCloseTo(13, 3);
    expect(outline.maxX).toBeCloseTo(378.5, 3);
    expect(outline.minY).toBeCloseTo(-3, 3);
    expect(outline.maxY).toBeCloseTo(height + 3, 3);
    const tree = buildFoldTree(r.panels);
    for (const amount of [0, 0.5, 1]) {
        const m = panelMatrices(tree, amount);
        expect(m.size).toBe(13);
        const world = r.panels.flatMap((p) => p.polygon.map((q) => toWorld(q).applyMatrix4(m.get(p.id)!)));
        expect(world.every((pt) => [pt.x, pt.y, pt.z].every(Number.isFinite))).toBe(true);
        if (amount === 1)
            for (const [key, limit] of [
                ['x', 121],
                ['y', 61],
                ['z', 161],
            ] as const) {
                const a = world.map((p) => p[key]);
                expect(Math.max(...a) - Math.min(...a), key).toBeLessThan(limit);
            }
    }
});
it('100010 compares the exported White 350 CAD layers', () => {
    const r = generateDieline({ ...sample('white-350g', 0.5), flapSizes: { standard: true, bleed: 5 } });
    const original = readFileSync('resources/js/fixtures/dielines/reverse-tuck-100010-120x60x160-white-350g-0.5mm-reference.dxf', 'utf8');
    const report = compareDielineDxf(original, dielineToDxf(r), 0.02);
    if (process.env.DIELINE_LAYER_LOG) console.log(JSON.stringify(report));
    expect(report.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
});
it('100010 respects disabled bleed and preserves manual edits and unnamed boards', () => {
    const p = sample('kraft-190g', 0.26);
    const off = generateDieline({ ...p, flapSizes: { standard: true, bleed: 0 } });
    expect(off.bleedPath).toBe('');
    expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
    const manual = { ...p, flapSizes: { standard: true, glue: 22 } };
    expect(generateDieline(manual).cutPath).toEqual(generateDieline({ ...manual, reverseTuck100010: undefined }).cutPath);
    expect(generateDieline(sample('kraft-custom', 0.26)).cutPath).toEqual(generateDieline({ ...p, reverseTuck100010: undefined }).cutPath);
});

it.for([
    ['corrugated-n', 1, 309, 74, 137.863325, 195],
    ['corrugated-f', 1.2, 308.8, 73.8, 138.263941, 194.8],
    ['corrugated-e', 1.5, 308.5, 73.5, 138.794987, 194.5],
    ['corrugated-b', 3, 306, 72, 141.236068, 193],
    ['corrugated-custom', 1.5, 308.5, 73.5, 138.794987, 194.5],
] as const)('100010 %s has the measured flute shoulder and 5 mm bleed', ([stock, t, height, y, left, right]) => {
    const r = generateDieline(sample(stock, t));
    expect(r.overallSize).toEqual({width: 375, height});
    expect(r.bleed).toBe(5);
    expect(r.panels.find(p => p.id === 'top-lid')!.hinge!.a.y).toBeCloseTo(y, 5);
    const dust = r.panels.find(p => p.id === 'top-dust-1')!.hinge!;
    expect(dust.a.x).toBeCloseTo(left, 5);
    expect(dust.b.x).toBeCloseTo(right, 5);
    const tree = buildFoldTree(r.panels);
    for (const angle of [0, .5, 1]) {
        const matrices = panelMatrices(tree, angle);
        expect(matrices.size).toBe(13);
        for (const matrix of matrices.values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
    }
});
