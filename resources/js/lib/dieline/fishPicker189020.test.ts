import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

it('189020 selects the four enabled boards and restores the paper drawing', { timeout: 60000 }, () => {
    const slug = 'hanging-fish-shaped-box';
    const preset = editorCatalogueMeasurement(added[slug] as BoxParams, slug)!;
    const params = newBoxParams(preset.params);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params } });
    const active = pickerMaterialGroups(params).flatMap(g => g.items).filter(item => !item.disabled);
    expect(active).toHaveLength(17); // white 210-400 g on (read 2026-12-29)
    expect(active.filter(i => i.value.startsWith('corrugated-')).map(i => i.value).sort())
        .toEqual(['corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n']);
    for (const [stock, t, min, max, h] of [
        ['corrugated-custom', 1.5, .8, 2, 250.4],
        ['corrugated-n', 1, .8, 1, 248.4],
        ['corrugated-f', 1.2, 1, 1.2, 251],
        ['corrugated-e', 1.5, 1.1, 2, 250.4],
        ['white-350g', .5, .5, .5, 246.4],
    ] as const) {
        const item = active.find(i => i.value === stock)!;
        const caliper = catalogueCaliper(params, stock, item.thicknessMm);
        expect(caliper, stock).toBe(t);
        expect(thicknessRange(params, stock)).toMatchObject({ min, max });
        store.setMaterial(stock, caliper!);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw Error(stock);
        expect(material).toBe(stock);
        expect(source.params).toMatchObject({ length: 80.6, width: 20.6, depth: 180.6, thickness: t, construction: 'folding' });
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        expect(sheet.overallSize).toEqual({ width: t === .5 ? 319.85 : 319.35, height: h });
        expect(sheet.bleed).toBe(t === .5 ? 3 : 5);
    }
});
