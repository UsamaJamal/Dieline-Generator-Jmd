import { expect, it } from 'vitest';
import type { BoxParams, Pt } from '@/types/design';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { bounds } from './geometry';
import { svgPathToPolylines } from './svgPath';
import { buildAssembly } from '../three/assembly';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { dielineToDxf } from '../export/dxf';

const cake = 'cake-paper-bag', fish = 'hanging-fish-shaped-box';
function drawing(slug: typeof cake | typeof fish, stock: string, t: number) {
    const p = newBoxParams(catalogueMeasurement(added[slug] as BoxParams, slug)!.params);
    const material = snapshot.materials.find(m => m.slug === stock)!;
    expect(material.customizable ? t : catalogueCaliper(p, stock, material.thicknessMm)).toBe(t);
    return drawingForMaterial({ ...p, thickness: t }, stock);
}

function near(points: Pt[], x: number, y: number) {
    expect(Math.min(...points.map(p => Math.hypot(p.x - x, p.y - y))), x + ', ' + y).toBeLessThan(.0015);
}

function verify(p: BoxParams, w: number, h: number, bleed: number) {
    const result = generateDieline(p);
    expect(result.overallSize.width).toBeCloseTo(w, 3);
    expect(result.overallSize.height).toBeCloseTo(h, 3);
    expect(result.bleed).toBe(bleed);
    const loops = svgPathToPolylines(result.bleedPath);
    expect(loops.map(l => l.closed)).toEqual(p.style === 'fish-hang' ? [true, true] : [true]);
    const extent = bounds(loops.map(l => l.pts));
    expect(extent.minX).toBeCloseTo(-bleed, 3);
    expect(extent.minY).toBeCloseTo(-bleed, 3);
    expect(extent.maxX).toBeCloseTo(w + bleed, 3);
    expect(extent.maxY).toBeCloseTo(h + bleed, 3);
    const dxf = dielineToDxf(result);
    for (const layer of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain('\n8\n' + layer + '\n');
    for (const stage of [0, .5, 1]) {
        const pieces = buildAssembly(p.style, result, stage, p.thickness);
        expect(pieces).toHaveLength(p.style === 'fish-hang' ? 2 : 1);
        for (const piece of pieces) {
            expect([...piece.position, ...piece.orientation.toArray()].every(Number.isFinite)).toBe(true);
            const matrices = panelMatrices(buildFoldTree(piece.result.panels), piece.fold);
            expect(matrices.size).toBe(piece.result.panels.length);
            expect([...matrices.values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
        }
    }
    return { result, cut: svgPathToPolylines(result.cutPath).flatMap(l => l.pts), green: loops.flatMap(l => l.pts) };
}

// 189020. Editor SVG mm, Manufacture, 80.6 × 20.6 × 180.6.
// t, height, head crease x, outer tab shoulder x, diagonal slot start x/y, head bleed shoulder y.
it.each([
    ['white-210g', .27, 246.86, 273.92, 202.6079, 191.1376, 41.2061, 164.88174],
    ['white-250g', .35, 246.70, 274, 202.5785, 191.0188, 40.9644, 164.72025],
    ['white-300g', .42, 246.56, 274.07, 202.5529, 190.9148, 40.7529, 164.57895],
    ['white-350g', .50, 246.40, 274.15, 202.5235, 190.796, 40.5112, 164.4175],
    ['kraft-190g', .26, 246.88, 273.91, 202.6115, 191.1525, 41.2363, 164.90192],
    ['kraft-250g', .33, 246.74, 273.98, 202.5859, 191.0485, 41.0248, 164.7606],
    ['kraft-350g', .46, 246.48, 274.11, 202.5382, 190.8554, 40.632, 164.49823],
    ['art-200g', .20, 247.00, 273.85, 202.6335, 191.2416, 41.4176, 165.02304],
    ['art-350g', .32, 246.76, 273.97, 202.5895, 191.0634, 41.055, 164.78079],
    ['art-custom', .50, 246.40, 274.15, 202.5235, 190.796, 40.5112, 164.4175],
    ['kraft-custom', .50, 246.40, 274.15, 202.5235, 190.796, 40.5112, 164.4175],
    ['white-custom', .50, 246.40, 274.15, 202.5235, 190.796, 40.5112, 164.4175],
] as const)('189020 %s keeps both pieces and the slot reliefs', (stock, t, h, hx, edge, sx, sy, shoulder) => {
    const { result, cut, green } = verify(drawing(fish, stock, t), 319.85, h, 3);
    expect(result.creasePaths).toHaveLength(28);
    near(cut, edge, 5 - t);
    near(cut, sx, sy);
    near(cut, 59.95, h - 29.72);
    near(green, hx - 3, shoulder - 3);
    near(green, 102.2811, h - 183.6);
    near(result.panels.find(q => q.id === 'head-wall')!.polygon, hx, h - 82.4);
});

// 189020 corrugated. Caliper, combined height, lock hinge Y, diagonal slot start and head hinge X.
it.each([
    ['corrugated-n', 1, 248.4, 8, 189.9246, 42.929, 274.15],
    ['corrugated-f', 1.2, 251, 11, 189.7389, 45.6033, 274.35],
    ['corrugated-e', 1.5, 250.4, 11, 189.2746, 44.6505, 274.65],
    ['corrugated-custom', 1.5, 250.4, 11, 189.2746, 44.6505, 274.65],
    ['corrugated-custom', .8, 248.8, 8, 190.1103, 43.2547, 273.95],
    ['corrugated-custom', 2, 252.4, 14, 188.8104, 46.8362, 275.15],
] as const)('189020 %s at %s mm keeps both pieces and the longer lock tabs', (stock, t, h, reach, sx, sy, hx) => {
    const { result, cut } = verify(drawing(fish, stock, t), 319.35, h, 5);
    expect(result.creasePaths).toHaveLength(28);
    near(cut, 202.206879, reach);
    near(cut, sx, sy);
    near(result.panels.find(q => q.id === 'head-wall')!.polygon, hx, h - 82.4);
});

// 18022001. Editor SVG mm, Manufacture, 160 × 100.6 × 100.6.
// Sheet height, back crease Y, gusset corner X/Y and upper bleed apex in editor coordinates.
const thin = [406.548439, 152.974219, 8.889181, 93.568968, 11.157082, 92.8591, 3];
const thick = [407.548439, 153.474219, 8.848691, 95.033493, 11.101759, 94.326576, 3];
const flute = [408.548439, 153.974219, 8.807899, 96.498043, 12.538213, 95.324898, 5];
it.each([
    ['white-210g', .27, thin], ['white-250g', .35, thin], ['white-300g', .42, thin], ['white-350g', .5, thick],
    ['white-400g', .55, thick], ['white-custom', .5, thick], ['kraft-190g', .26, thin], ['kraft-250g', .33, thin],
    ['kraft-350g', .46, thin], ['kraft-custom', .5, thick], ['art-200g', .20, thin], ['art-350g', .32, thin],
    ['art-custom', .5, thick], ['corrugated-n', 1, flute], ['corrugated-f', 1, flute], ['corrugated-custom', 1, flute],
] as const)('18022001 %s checks both handles and gusset bends', (stock, t, [h, base, x, y, bx, by, bleed]) => {
    const { result, cut, green } = verify(drawing(cake, stock, t), 361.2, h, bleed);
    expect(result.creasePaths).toHaveLength(20);
    near(cut, x, y);
    near(cut, 361.2 - x, h - y);
    near(cut, 147.6, 40);
    near(cut, 220.6, h - 27);
    near(green, bx - bleed, by - bleed);
    near(result.panels.find(q => q.id === 'base')!.polygon, 100.6, base);
});

it.each([cake, fish] as const)('%s leaves saved, resized and unpaired settings alone', slug => {
    const p = drawing(slug, 'white-350g', .5);
    const legacy = added[slug] as BoxParams;
    for (const change of [{ length: p.length + 1 }, { thickness: .49 }, { flapSizes: { glue: 12 } }]) {
        expect(generateDieline({ ...p, ...change })).toEqual(generateDieline({ ...legacy, ...change }));
    }
    expect(generateDieline(drawingForMaterial(p, 'unmeasured'))).toEqual(generateDieline(legacy));
});
