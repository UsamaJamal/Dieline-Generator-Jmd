import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { flapFields } from './flaps';
import { layersFor } from './foldingEditorChecks';
import { generateDieline, newBoxParams, validateParams } from './index';
import drawings from './reference/carton-201010-434.json';
import { publicHscProfile } from './styles/editorCartonProfile';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#fff', inside: '#fff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const preset = catalogueMeasurement(seeds['half-slotted'] as BoxParams, 'half-slotted')!;
const dimensions = { length: 434, width: 214, depth: 274 };
function select(stock: string) {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params: newBoxParams(preset.params) } });
    store.updateParams(dimensions);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a carton');
    const grade = snapshot.materials.find(m => m.slug === stock)!;
    store.setMaterial(stock, catalogueCaliper(before.params, stock, grade.thicknessMm) ?? undefined);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a carton');
    expect(material).toBe(stock);
    expect(source.params).toMatchObject(dimensions);
    expect(isManufactureTemplate(source.params, material)).toBe(true);
    const p = drawingForMaterial(source.params, material);
    expect(validateParams(p)).toEqual([]);
    return p;
}

it('201010 uses the 108 mm B3 bottom flaps and preserves the older demo, custom flaps and saved boxes', () => {
    const p = select('corrugated-b');
    expect(flapFields(p).flapMain.value).toBe(108);
    expect(flapFields(p).flapSide.value).toBe(110);
    expect(generateDieline(p).overallSize).toEqual({ width: 1340, height: 382 });
    for (const patch of [{ length: 435 }, { thickness: 2.9 }, { flapSizes: { flapMain: 100 } },
        { halfSlotted201010: true }, { measuredPaperPreset: undefined }]) {
        expect(publicHscProfile({ ...p, ...patch })).toBeUndefined();
    }
});

it('201010 offers C, BE and A at 434 mm while BB and heavier boards stay disabled', () => {
    const items = pickerMaterialGroups({ ...preset.params, ...dimensions }).flatMap(group => group.items);
    const enabled = items.filter(item => !item.disabled).map(item => item.value);
    expect(enabled).toHaveLength(21);
    expect(enabled.sort()).toEqual(Object.keys(drawings).sort());
    expect(items.find(item => item.value === 'corrugated-bb')?.disabled).toBe(true);
});

const reports: Record<string, unknown> = {};
it.each(Object.entries(drawings))('201010 compares %s at 434 × 214 × 274 mm to the live drawing', { timeout: 45_000 }, (stock, row) => {
    const p = select(stock);
    expect(p.thickness).toBe(row.t);
    const sheet = generateDieline(p);
    expect(sheet.overallSize).toEqual({ width: row.w, height: row.h });
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.panels).toHaveLength(9);
    expect(sheet.panels.filter(panel => panel.hinge)).toHaveLength(8);
    const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    reports[stock] = {
        input: [p.length, p.width, p.depth, p.thickness], mode: 'Manufacture', bleed: row.bleedMm,
        source: 'editor-svg', test: 'halfSlottedPublic201010.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.HALFSLOTTED201010_PUBLIC_REPORT;
    if (file) writeFileSync(file, JSON.stringify(reports, null, 2) + '\n');
});
