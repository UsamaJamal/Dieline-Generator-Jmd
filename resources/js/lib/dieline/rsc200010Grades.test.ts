import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { resolveFlaps } from './flaps';
import { layersFor } from './foldingEditorChecks';
import { generateDieline, newBoxParams, validateParams } from './index';
import grades from './reference/carton-200010-editor.json';
import { isEditorCarton } from './styles/editorCartonProfile';

const slug = 'shipping-box';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};

it('200010 fixes BCB at 10 mm at the measured dimensions', () => {
    const stock = 'corrugated-bcb';
    const p = drawingForMaterial({ ...fresh, thickness: 10 }, stock);
    expect(thicknessRange(fresh, stock)).toMatchObject({ min: 10, max: 10 });
    expect(catalogueCaliper(fresh, stock, 11)).toBe(10);
    expect(validateParams(p)).toEqual([]);
    for (const thickness of [9.99, 10.01, 11]) {
        expect(validateParams({ ...p, thickness })).not.toEqual([]);
    }
    expect(validateParams({ ...p, thickness: 9, measuredPaperPreset: undefined })).toEqual([]);
});

it('200010 keeps saved settings, manual controls and the E-flute archive separate', () => {
    expect(choices).toHaveLength(27);
    expect(choices.map(c => c.value).sort()).toEqual([...Object.keys(grades), 'corrugated-e'].sort());
    expect(isEditorCarton(fresh, 'unmeasured-stock')).toBe(false);
    const archived = { ...fresh, thickness: 1.5 };
    expect(generateDieline(drawingForMaterial(archived, 'corrugated-e'))).toEqual(generateDieline({ ...seed, thickness: 1.5 }));
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(isEditorCarton(p)).toBe(true);
        expect(catalogueCaliper(fresh, stock)).toBe(row.t);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 303 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { bleed: 3 } },
        ]) expect(isEditorCarton(variant)).toBe(false);
    }
});

for (const [stock, row] of Object.entries(grades)) {
    it('200010 Manufacture ' + stock + ' exports each flap, slot, crease and bleed', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: 'corrugated-b', source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric carton');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('corrugated');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        expect(validateParams(p)).toEqual([]);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([300, 200, 150, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        // Paper can have contiguous scores. Verify all 12 axes before
        // collinear merging and check the exported set below.
        const axes = sheet.panels.flatMap(({ hinge }) =>
            hinge ? [[hinge.a.x, hinge.a.y, hinge.b.x, hinge.b.y]] : []);
        // buildDielineResult snaps hinge endpoints to 0.001 mm.
        const axis = ([x, y, u, v]: number[]) =>
            [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)].map(n => n.toFixed(3)).join(',');
        expect(row.scores).toHaveLength(12);
        expect(axes.map(axis).sort()).toEqual(row.scores.map(axis).sort());
        const cuts = sampleSvg(row.cut), bleeds = sampleSvg(row.bleed);
        expect(cuts).toHaveLength(1);
        expect(cuts[0].closed).toBe(true);
        expect(bleeds).toHaveLength(1);
        expect(sheet.panels).toHaveLength(13);
        expect(row.faces).toHaveLength(13);
        for (const path of row.faces) {
            const original = sampleSvg(path)[0].points;
            const matches = sheet.panels.filter(panel =>
                maxGap(original, panel.polygon) <= .02 && maxGap(panel.polygon, original) <= .02);
            expect(matches).toHaveLength(1);
        }
        const flaps = resolveFlaps(p);
        expect(flaps.glue).toBeCloseTo(row.scores.filter(([x,,u]) => x === u).reduce((min, line) => Math.min(min, line[0]), Infinity), 5);
        expect(flaps.bleed).toBe(row.bleedMm);
        expect(flaps.flapMain).toBeCloseTo(row.scores[0][1], 5);
        expect(flaps.flapSide).toBeCloseTo(row.scores[4][1], 5);
        expect(flaps.foldOffset).toBeCloseTo(flaps.flapSide - flaps.flapMain, 5);
        const ref = editorDxf(cuts, row.scores, bleeds, row.bleedMm);
        const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        proofs['200010/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'rsc200010Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.RSC_GRADE_REPORT) writeFileSync(process.env.RSC_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
