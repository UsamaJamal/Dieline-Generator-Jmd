import { afterAll, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import type { BoxParams } from '@/types/design';
import catalogue from '@/fixtures/dielines/catalogue-added-20261221.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, extractPart, withBoard } from './index';
import { editorDxf, sampleSvg } from './editorSvgReference';
import readings from './reference/rigid-36201101.json';

const slug = 'square-drawer-gift-box';
const params = catalogueMeasurement(catalogue[slug] as BoxParams, slug)!.params;
const summary: Record<string, unknown> = {};
type Comparison = {
    status: string;
    referenceToCandidate?: { maxMm: number };
    candidateToReference?: { maxMm: number };
};

// 36201101, Manufacture 210 × 210 × 60 mm. No wrap stock selector in the
// reference. Preserve the native five origins, independent of local packing.
for (const [core, sheets] of Object.entries(readings)) {
    it('36201101 compares five exported pieces at ' + core + ' mm', {timeout: 40000}, () => {
        const box = generateDieline({ ...params, ...withBoard(params, Number(core)) });
        const parts: Record<string, unknown> = {};
        expect(Object.keys(sheets)).toEqual(['drawer-board','drawer','liner','sleeve-board','sleeve']);
        for (const [part, ref] of Object.entries(sheets)) {
            const sheet = extractPart(box, part);
            const cuts = sampleSvg(ref.cut);
            const creases = ref.folds ? ref.folds.split(' ').map(s => s.split(',').map(Number)) : [];
            const bleed = ref.bleed ? sampleSvg(ref.bleed) : [];
            expect(creases.length).toBe(({ 'drawer-board':4, drawer:32, liner:0, 'sleeve-board':3, sleeve:16 } as Record<string, number>)[part]);
            expect(bleed.length).toBe(part.endsWith('-board') ? 0 : 1);
            const pair = compareDielineDxf(editorDxf(cuts, creases, bleed, 3), dielineToDxf(sheet), .02);
            const layers = pair.layers as Record<string, Comparison>;
            const errors: Record<string, number | null> = {};
            for (const name of ['cut', 'crease', 'bleed']) {
                const absent = (name === 'crease' && part === 'liner') || (name === 'bleed' && part.endsWith('-board'));
                const result = layers[name];
                expect(result.status, part + ' ' + name + ' ' + JSON.stringify(result)).toBe(absent ? 'absent in both; not checked' : 'sampled match');
                errors[name] = absent ? null : Math.ceil(1e6 * Math.max(result.referenceToCandidate!.maxMm, result.candidateToReference!.maxMm)) / 1e6;
            }
            const { width, height } = pair.referenceOverallMm;
            expect(sheet.overallSize.width).toBeCloseTo(width, 3);
            expect(sheet.overallSize.height).toBeCloseTo(height, 3);
            parts[part] = { width, height, errors };
        }
        summary[core] = parts;
    });
}

it('36201101 keeps all five verified 2 mm exports intact when the local wrap finish changes', {timeout: 60000}, () => {
    registerMaterials(snapshot.materials.map(m => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
    const store = useEditorStore.getState();
    store.loadDesign({...store.design, source: {kind: 'parametric', params}});
    const finishes = pickerMaterialGroups(params).flatMap(g => g.items).filter(m => !m.disabled).map(m => m.value).sort();
    expect(finishes).toEqual(['art-157g', 'art-200g', 'art-custom', 'kraft-120g', 'kraft-custom', 'leatherette', 'linen', 'wrap-paper']);
    const exported = (p: BoxParams) => {
        const result = generateDieline(p);
        return Object.keys(readings['2']).map(key => dielineToDxf(extractPart(result, key)));
    };
    const expected = exported(params);
    for (const finish of finishes) {
        store.setMaterial(finish);
        const { material, source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw Error('Unexpected artwork type');
        expect(material).toBe(finish);
        expect(source.params.thickness).toBe(2);
        expect(exported(drawingForMaterial(source.params, material))).toEqual(expected);
    }
});

afterAll(() => {
    if (process.env.DRAWER_REPORT) writeFileSync(process.env.DRAWER_REPORT, JSON.stringify(summary, null, 2) + '\n');
});
