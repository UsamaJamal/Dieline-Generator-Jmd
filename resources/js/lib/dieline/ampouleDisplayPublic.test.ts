import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import seal from './reference/seal-end-116011-120.6.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import ampoule from './reference/ampoule-10201104-45.json';
import display from './reference/display-171002-312.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

function start(slug: 'display-box' | 'buttonhole-ampoule-box') {
    const preset = editorCatalogueMeasurement(added[slug] as BoxParams, slug)!;
    const params = newBoxParams(preset.params);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params } });
    return params;
}
function current() {
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric template');
    return drawingForMaterial(source.params, material);
}
function compare(row: typeof ampoule.paths[number], w: number, h: number) {
    const input = current();
    expect(isManufactureTemplate(input, input.measuredEditorStock)).toBe(true);
    const sheet = generateDieline(input);
    expect(sheet.overallSize.width).toBeCloseTo(w, 5);
    expect(sheet.overallSize.height).toBeCloseTo(h, 5);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
    const matched = { status: 'sampled match' };
    expect(compareDielineDxf(ref, dielineToDxf(sheet), .02).layers, input.measuredEditorStock)
        .toMatchObject({cut: matched, crease: matched, bleed: matched});
    return sheet;
}

it('10201104 switches all enabled picker grades at the public Manufacture size', () => {
    const params = start('buttonhole-ampoule-box');
    expect([params.length, params.width, params.depth]).toEqual([45, 45, 60]);
    const items = pickerMaterialGroups(params).flatMap(g => g.items).filter(i => !i.disabled);
    expect(items.map(i => i.value).sort()).toEqual(Object.keys(ampoule.stocks).sort());
    for (const item of items) {
        const grade = ampoule.stocks[item.value as keyof typeof ampoule.stocks];
        const t = catalogueCaliper(current(), item.value, item.thicknessMm);
        expect(t).toBe(grade.t);
        useEditorStore.getState().setMaterial(item.value, grade.t);
        expect(current().thickness).toBe(t);
        const row = ampoule.paths[grade.index];
        // The live Custom White selection followed corrugated with 5 mm retained.
        // At the normal paper margin the identical white 350 tooling uses 3 mm.
        if (item.value === 'white-custom') {
            compare(ampoule.paths[ampoule.stocks['white-350g'].index], 192.5, 150.75);
            useEditorStore.getState().updateParams({ flapSizes: { standard: true, bleed: 5 } });
        }
        const sheet = compare(row, grade.t === 1 ? 192 : 192.5, row.scores[0][1] + 95.5);
        if (item.value === 'white-custom') useEditorStore.getState().updateParams({ flapSizes: { standard: true } });
        expect(sampleSvg(sheet.cutPath).map(p => p.closed)).toEqual([true,false,false]);
    }
}, 60000);

it('171002 switches from E to A and back at the screenshot size without carrying over the previous slots', () => {
    start('display-box');
    const store = useEditorStore.getState();
    store.updateParams({length: 312, width: 202, depth: 101});
    for (const stock of ['corrugated-e', 'corrugated-a', 'corrugated-a-45', 'corrugated-e'] as const) {
        const row = display[stock];
        if (stock === 'corrugated-a-45') store.updateParams({ thickness: 4.5 });
        else store.setMaterial(stock, catalogueCaliper(current(), stock)!);
        expect(current().thickness).toBe(row.t);
        const sheet = compare(row,404,stock === 'corrugated-e' ? 629 : 650);
        expect(sheet.panels.find(p => p.id === 'base')?.holes).toHaveLength(4);
    }
}, 60000);

it.each(Object.entries(seal.stock))('116011 measures the 27 faces for %s', (stock, key) => {
    const row = seal.profiles[key as keyof typeof seal.profiles];
    const preset = editorCatalogueMeasurement(earlier['seal-end'] as BoxParams, 'seal-end')!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params: newBoxParams(preset.params) } });
    store.updateParams({length: 120.6, width: 60.6, depth: 160.6});
    const params = current();
    const choices = pickerMaterialGroups(params).flatMap(g => g.items).filter(item => !item.disabled);
    expect(choices.map(i => i.value).sort()).toEqual(Object.keys(seal.stock).sort());
    const item = choices.find(i => i.value === stock)!;
    store.setMaterial(stock, catalogueCaliper(params, stock, item.thicknessMm) ?? undefined);
    expect(current().thickness).toBe(row.t);
    const flute = stock.startsWith('corrugated-');
    const sheet = compare(row, flute ? 377.4 : 377.9, flute ? 307.2 : 306.2);
    expect(sheet.bleed).toBe(flute ? 5 : 3);
    expect(sheet.panels).toHaveLength(27);
    expect(sheet.creasePaths).toHaveLength(35);
}, 30000);

it('16001002 shows the width on the base with both overall dimensions intact', () => {
    const p: BoxParams = { style: 'lid-base', length: 240, width: 200, depth: 60, thickness: 1.5,
        unit: 'mm', construction: 'folding', options: { perfumeLid: true } };
    const sheet = generateDieline(p);
    for (const side of ['inside', 'outside'] as const) {
        const marks = pickBasicDimensions(sheet, side, p);
        expect(marks.map(m => m.valueMm)).toEqual([240,200,60]);
        expect(marks[1].y2 - marks[1].y1).toBe(200);
        expect(marks[1].x1).toBe(side === 'outside' ? 120 : sheet.overallSize.width - 120);
    }
});
