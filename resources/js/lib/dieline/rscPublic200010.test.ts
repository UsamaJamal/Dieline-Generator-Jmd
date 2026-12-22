import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { layersFor } from './foldingEditorChecks';
import { generateDieline, newBoxParams, validateParams } from './index';
import refs from './reference/carton-200010-434.json';
import { publicRscProfile } from './styles/rsc200010';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const preset = editorCatalogueMeasurement(earlier['shipping-box'] as BoxParams, 'shipping-box')!;
const fresh = newBoxParams(preset.params);
const choices = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(m => !m.disabled);
// Groups of identical public editor cut, score and bleed contours at the observed calipers.
const groups: Record<keyof typeof refs, Record<string, number>> = {
    'white-210g': { 'white-210g': .27, 'white-250g': .35, 'kraft-190g': .26, 'kraft-250g': .33, 'art-200g': .2, 'art-350g': .32, 'art-custom': .2 },
    'white-300g': { 'white-300g': .42, 'white-350g': .5, 'white-400g': .55, 'white-custom': .5, 'kraft-350g': .46, 'kraft-custom': .5 },
    'corrugated-n': { 'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-custom': 1.5 },
    'corrugated-b': { 'corrugated-b': 3 },
    'corrugated-c': { 'corrugated-c': 4, 'corrugated-be': 4 },
    'corrugated-a': { 'corrugated-a': 5 },
    'corrugated-bb': { 'corrugated-bb': 6 },
    'corrugated-bc': { 'corrugated-bc': 7 },
    'corrugated-ab': { 'corrugated-ab': 8, 'corrugated-ac': 8 },
    'corrugated-aa': { 'corrugated-aa': 9, 'corrugated-ac': 9 },
    'b-2.5': { 'corrugated-b': 2.5 },
};
it('offers only the 26 public RSC choices and preserves other settings', () => {
    expect(preset.material).toBe('corrugated-b');
    expect(choices.map(m => m.value).sort()).toEqual([...new Set(Object.values(groups).flatMap(g => Object.keys(g)))].sort());
    expect(thicknessRange(fresh, 'corrugated-custom')).toMatchObject({min:.8, max:9});
    for (const p of [{ ...fresh, measuredPaperPreset: undefined }, { ...fresh, flapSizes: { bleed: 4 } }, { ...fresh, width: 215 }])
        expect(publicRscProfile(p, 'corrugated-b')).toBeUndefined();
});
for (const key of Object.keys(groups) as (keyof typeof groups)[]) {
    const row = refs[key];
    for (const [stock, t] of Object.entries(groups[key])) {
        it('200010 public Manufacture ' + stock + ' ' + t + ' mm', { timeout: 60000 }, () => {
            const choice = choices.find(m => m.value === stock)!;
            const store = useEditorStore.getState();
            store.loadDesign({ ...store.design, material: preset.material, source: { kind: 'parametric', params: fresh } });
            store.setMaterial(stock, catalogueCaliper(fresh, stock, choice.thicknessMm) ?? undefined);
            if (key === 'b-2.5' || (stock === 'corrugated-ac' && t === 8)) store.updateParams({ thickness: t });
            const { source, material } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw new Error('Expected shipping carton');
            const p = drawingForMaterial(source.params, material);
            expect([p.length,p.width,p.depth,p.thickness,material]).toEqual([434,214,278,t,stock]);
            expect(isManufactureTemplate(p, material)).toBe(true);
            expect(validateParams(p)).toEqual([]);
            const sheet = generateDieline(p);
            expect(sheet.overallSize.width).toBeCloseTo(row.w, 4);
            expect(sheet.overallSize.height).toBeCloseTo(row.h, 4);
            expect(sheet.bleed).toBe(5);
            expect(sheet.panels.filter(p => p.hinge)).toHaveLength(12);
            const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), 5);
            layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        });
    }
}
