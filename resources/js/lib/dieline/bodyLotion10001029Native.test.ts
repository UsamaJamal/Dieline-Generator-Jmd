import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { buttonholeDetails, buttonholeMarks } from '@/components/editor/buttonholeMeasurements';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

it('10001029 preserves the public 3 mm margin and the native 5 mm White 350 setting', { timeout: 60_000 }, () => {
    const slug = 'body-lotion-box';
    const preset = catalogueMeasurement(earlier[slug] as BoxParams, slug)!;
    const fresh = newBoxParams(preset.params);
    const items = pickerMaterialGroups(fresh).flatMap(group => group.items);
    expect(items.filter(g => !g.disabled)).toHaveLength(17);
    expect(items.find(g => g.value === 'kraft-120g')?.disabled).toBe(true);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    store.setMaterial('white-300g', .42);
    store.setMaterial(preset.material, preset.params.thickness);
    const selected = () => {
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        return drawingForMaterial(source.params, material);
    };
    expect(preset.material).toBe('white-350g');
    expect([fresh.length, fresh.width, fresh.depth, fresh.thickness]).toEqual([60, 45, 120, .5]);
    const draw = () => {
        const params = selected();
        const sheet = generateDieline(params);
        const margin = buttonholeDetails(params).find(d => d.key === 'bleed')!;
        const label = buttonholeMarks(sheet, params, 'outside', 'bleed', ['bleed'])[0];
        expect(margin.value).toBe(sheet.bleed);
        expect(label.text).toBe(sheet.bleed + ' mm');
        // The bleed contour starts at the 13 mm glue score minus the margin.
        expect(label.to?.x).toBeCloseTo(13 - margin.value, 4);
        return sheet;
    };
    const original = draw();
    expect(original.bleed).toBe(3);
    store.updateParams({ flapSizes: { ...fresh.flapSizes, bleed: 5 } });
    const sheet = draw();
    expect(sheet.bleed).toBe(5);
    expect(sheet.cutPath).toBe(original.cutPath);
    expect(sheet.creasePaths).toEqual(original.creasePaths);
    expect(sheet.bleedPath).not.toBe(original.bleedPath);
    const reference = readFileSync('resources/js/fixtures/dielines/body-lotion-10001029-60x45x120-white-350g-0.5mm-reference.dxf', 'utf8');
    const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
    expect(report.unsupportedReference).toEqual([]);
    expect(report.unsupportedCandidate).toEqual([]);
    for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(222.5, 4);
        expect(size.height).toBeCloseTo(235, 4);
    }
    for (const layer of Object.values(report.layers as Record<string, { status: string }>)) {
        expect(layer.status, JSON.stringify(layer)).toBe('sampled match');
    }
    store.updateParams({ flapSizes: fresh.flapSizes });
    expect(draw()).toEqual(original);
    if (process.env.LOTION_10001029_NATIVE_REPORT) writeFileSync(process.env.LOTION_10001029_NATIVE_REPORT, JSON.stringify(report, null, 2));
});
