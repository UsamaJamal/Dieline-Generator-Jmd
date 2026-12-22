import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { buildOverallDimensionSpecs, formatDimension, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import ampoule from './reference/ampoule-10201104-45.json';

const products = { ...snapshot.products, ...added } as Record<string, BoxParams>;
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function openBox(slug: string, stock: string, t: number, edits?: Partial<BoxParams>) {
    const params = newBoxParams(catalogueMeasurement(products[slug], slug)!.params);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params } });
    store.setMaterial(stock, t);
    if (edits) store.updateParams(edits);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected parametric box');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    const input = drawingForMaterial(source.params, material);
    return { sheet: generateDieline(input), params: source.params, input };
}

// Chrome, Pacdora Manufacture, 22 December 2026. Labels and actual knife bounds are independent.
for (const [slug, stock, t, width, height, cutHeight] of [
    ['bakery-window-box', 'white-210g', .27, 409.3, 750.52, 750.525],
    ['hanging-window-box', 'white-250g', .35, 315.5, 281.78, 281.775],
    ['cake-box-with-window', 'white-350g', .5, 684.5, 315.51, 315.545317829],
    ['window-box', 'white-350g', .5, 497.9, 537.5, 537.5],
] as const) {
    it(slug + ' keeps the measured cut and shows the editor dimensions on both sides', () => {
        const { sheet, params } = openBox(slug, stock, t);
        expect(sheet.overallSize.height).toBeCloseTo(cutHeight, 6);
        for (const side of ['outside', 'inside'] as const) {
            const specs = buildOverallDimensionSpecs(sheet, side);
            expect(specs.map(s => formatDimension(s.labelMm ?? s.valueMm, 'mm'))).toEqual([width + ' mm', height + ' mm']);
            expect(specs[1].y2).toBeCloseTo(cutHeight, 6);
            expect(specs[1].y1).toBeCloseTo(slug === 'cake-box-with-window' ? .036788218 : 0, 6);
            if (slug === 'window-box') {
                const [length, width, depth] = pickBasicDimensions(sheet, side, params);
                expect([length, width, depth].map(s => formatDimension(s.valueMm, 'mm')))
                    .toEqual(['120.6 mm', '120.6 mm', '301.1 mm']);
                expect(length.y1).toBeCloseTo(165.125, 5);
                expect(width.y1).toEqual(length.y1);
                expect(depth.y2 - depth.y1).toBeCloseTo(301.1, 5);
                expect(depth.x1).toBeCloseTo(side === 'outside' ? 46.15 : 497.9 - 46.15, 5);
            }
        }
    });
}

it('10201104 White 350 at the public size keeps two slits, twelve scores and a 3 mm margin', () => {
    const slug = 'buttonhole-ampoule-box';
    const { sheet, input } = openBox(slug, 'white-350g', .5, { length: 45, width: 45, depth: 60 });
    expect(sheet.overallSize).toEqual({ width: 192.5, height: 150.75 });
    expect(sheet.creasePaths).toHaveLength(12);
    expect(sampleSvg(sheet.cutPath).map(p => p.closed)).toEqual([true, false, false]);
    const row = ampoule.paths[ampoule.stocks['white-350g'].index];
    const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
    const matched = { status: 'sampled match' };
    expect(result.layers).toMatchObject({ cut: matched, crease: matched, bleed: matched });
    expect(generateDieline({ ...input, measuredPaperPreset: undefined }).overallSize.width).toBe(193);
    expect(generateDieline({ ...input, measuredEditorStock: 'white-210g' }).overallSize.width).toBe(193);
    expect(generateDieline({ ...input, flapSizes: { standard: true, bleed: 0 } }).bleedPath).toBe('');
    expect(openBox(slug, 'white-350g', .5).sheet.overallSize).toEqual({ width: 178.5, height: 139.75 });
}, 30000);
