import { expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { bounds, generateDieline, newBoxParams } from './index';
import tray from './reference/four-corner-120100-305.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function open(slug: 'shipping-box' | 'snap-lock-bottom-box' | 'four-corner-tray') {
    const product = slug === 'snap-lock-bottom-box' ? snapshot.products[slug] : earlier[slug];
    const preset = editorCatalogueMeasurement(product as BoxParams, slug)!;
    const params = newBoxParams(preset.params);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params } });
    return store;
}

function current() {
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Parametric design expected');
    return drawingForMaterial(source.params, material);
}

it('102010 resets custom calipers after a different stock and keeps C and D at 38 mm', () => {
    const store = open('snap-lock-bottom-box');
    for (const [stock, expected] of [['white-300g',.42],['art-custom',.2],['white-custom',.5],
        ['corrugated-custom',1.5],['kraft-custom',.5],['white-300g',.42]] as const) {
        const t = catalogueCaliper(current(), stock, stock.endsWith('custom') ? null : expected);
        expect(t).toBe(expected);
        store.setMaterial(stock, t!);
        const input = current();
        expect([input.length,input.width,input.depth,input.thickness]).toEqual([120.6,60.6,161.1,expected]);
        const result = generateDieline(input);
        for (const id of ['top-dust-1','top-dust-2']) {
            const flap = result.panels.find(p => p.id === id)!;
            expect(flap.hinge!.a.y - bounds([flap.polygon]).minY, stock + ' ' + id).toBeCloseTo(38,4);
        }
    }
});
it('102010 keeps the height during manual custom thickness changes', () => {
    const store = open('snap-lock-bottom-box');
    for (const [stock, t] of [['white-custom', .42], ['art-custom', .31], ['kraft-custom', .35], ['corrugated-custom', 1.8]] as const) {
        store.setMaterial(stock, t);
        const sheet = generateDieline(current());
        for (const id of ['top-dust-1','top-dust-2']) {
            const flap = sheet.panels.find(p => p.id === id)!;
            expect(flap.hinge!.a.y - bounds([flap.polygon]).minY).toBeCloseTo(38, 4);
        }
    }
});
it('200010 opens on B3 Manufacture and still resolves both older controls on resize', () => {
    const store = open('shipping-box');
    const fresh = current();
    expect([fresh.length,fresh.width,fresh.depth,fresh.thickness]).toEqual([434,214,278,3]);
    expect(isManufactureTemplate(fresh,'corrugated-b')).toBe(true);
    expect(generateDieline(fresh).overallSize).toEqual({width:1340,height:494});
    store.updateParams({length:300,width:200,depth:150});
    expect(current().options?.rscReference).toBeUndefined();
    expect(generateDieline(current()).overallSize).toEqual({width:1044,height:352});
    store.setMaterial('corrugated-e',1.5);
    expect(generateDieline(current()).overallSize).toEqual({width:1044,height:351});
});
it.each(Object.entries(tray))('120100 checks %s nominal width separately from the actual cut', (stock,row) => {
    const store = open('four-corner-tray');
    expect(useEditorStore.getState().design.material).toBe('white-210g');
    expect(current()).toMatchObject({ length: 305, width: 202, depth: 61, thickness: 0.27 });
    const paper = stock === 'white-210g';
    store.setMaterial(stock,paper ? .27 : 1.5);
    const input = current();
    expect(isManufactureTemplate(input,stock)).toBe(true);
    const sheet = generateDieline(input);
    expect(sheet.overallSize).toEqual({width:paper ? 427.46 : 427,height:324});
    expect(sheet.creasePaths).toHaveLength(8);
    expect(sheet.solidCreasePaths).toHaveLength(4);
    for (const side of ['outside','inside'] as const) {
        expect(buildOverallDimensionSpecs(sheet,side).map(d=>d.valueMm)).toEqual([paper ? 427.23 : 427,324]);
        expect(pickBasicDimensions(sheet,side,input).map(d=>Number(d.valueMm.toFixed(3)))).toEqual([305,202,61]);
    }
    const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
    const match = {status:'sampled match'};
    expect(compareDielineDxf(ref,dielineToDxf(sheet),.02).layers).toMatchObject({cut:match,crease:match,bleed:match});
},30000);
