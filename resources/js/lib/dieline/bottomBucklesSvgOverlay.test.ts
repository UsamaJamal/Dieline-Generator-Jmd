import { writeFileSync } from 'node:fs';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import baseGrades from './reference/bottom-buckles-111070-editor.json';
import heavy from './reference/bottom-buckles-111070-4mm.json';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { layersFor } from './foldingEditorChecks';

const editor = { ...baseGrades, 'corrugated-c': heavy, 'corrugated-be': heavy };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#fff', inside: '#fff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

// 111070, Manufacture mm, default tooling. Use the raw Pacdora editor paths
// directly. The reference must never call the production path reader or writer.
const slug = 'tuck-bottom-buckles';
const fresh = newBoxParams(catalogueMeasurement({style: slug, length:200.6,width:120.6,depth:250.3,unit:'mm',thickness:.5,construction:'folding'}, slug)!.params);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(editor)) {
    it('111070 ' + stock + ' exports the editor outline, handle, scores and bleed', { timeout: 30000 }, () => {
        const bleed = row.bleedMm;
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: thickness!, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(["mm", 200.6, 120.6, 250.3]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(cuts.map(p => p.closed)).toEqual([true,false]);
        expect(margin.map(p => p.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(8);
        const candidate = dielineToDxf(sheet);
        const result = compareDielineDxf(editorDxf(cuts, row.scores, margin, bleed), candidate, .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
            expect(size.width).toBeCloseTo(row.w, 3);
            expect(size.height).toBeCloseTo(row.h, 3);
        }
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        report['111070/' + slug + '/' + stock] = {
            input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'bottomBucklesSvgOverlay.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.DIELINE_SVG_REPORT) writeFileSync(process.env.DIELINE_SVG_REPORT, JSON.stringify(report, null, 2) + '\n');
});

it('111070 switches C and BE with a measured shoulder transition at 3.75 mm', { timeout: 60000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'white-350g', source: { kind: 'parametric', params: fresh } });
    for (const [stock, t] of [['corrugated-c', 4], ['corrugated-c', 3.5], ['corrugated-c', 3.74],
        ['corrugated-c', 3.75], ['corrugated-be', 4]] as const) {
        const item = pickerMaterialGroups(fresh).flatMap(g => g.items).find(m => m.value === stock);
        expect(item?.disabled).toBe(false);
        expect(thicknessRange(fresh, stock)).toMatchObject({ min: stock === 'corrugated-c' ? 3.5 : 4, max: 4 });
        store.setMaterial(stock, catalogueCaliper(fresh, stock, item!.thicknessMm) ?? undefined);
        if (t !== 4) store.updateParams({ thickness: t });
        const { material, source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected Bottom Buckles');
        const p = drawingForMaterial(source.params, material);
        expect([p.style, p.construction, p.thickness, material]).toEqual([slug, 'folding', t, stock]);
        const sheet = generateDieline(p);
        const row = t < 3.75 ? editor['corrugated-b'] : heavy;
        const ref = editorDxf(sampleSvg(row.cut), row.scores, sampleSvg(row.bleed), row.bleedMm);
        layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    }
});
