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
import { layersFor } from './foldingEditorChecks';
import { generateDieline, newBoxParams, validateParams } from './index';
import grades from './reference/insert-tuck-310190-editor.json';
import previous from './reference/inserts-310140-310190-editor.json';
import { isTuck310190 } from './styles/tuck310190Profile';

const slug = 'custom-dimensions-tuck-end-folding-inserts';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};
const ids = ['tuck', 'front', 'lid', 'side-left', 'side-left-flap', 'side-right', 'side-right-flap',
    'back', 'base', 'end-left-wall', 'end-right-wall', 'end-left-top', 'end-right-top',
    'end-left-foot', 'end-left-inner', 'end-right-foot', 'end-right-inner'];
const old = previous['310190'];
const all = { ...grades, 'corrugated-e': { ...old, t: old.input[3] } };

const greyed310190 = (s: string) => s.startsWith('art-') || /^corrugated-(ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(s);
it('310190 retains manual calipers, changed sizes and unmarked designs', () => {
    // 2026-12-31 scratch: art + AB+ greyed (shown, not selectable), N-BC on.
    expect(choices.map(c => c.value).sort()).toEqual(Object.keys(all).filter(s => !greyed310190(s)).sort());
    expect(isTuck310190(fresh, 'unmeasured-stock')).toBe(false);
    expect(generateDieline(drawingForMaterial(fresh, 'unmeasured-stock'))).toEqual(generateDieline(seed));
    for (const [stock, row] of Object.entries(all)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(isTuck310190(p)).toBe(true);
        if (stock.endsWith('-custom')) expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 303 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { glue: 3 } },
        ]) {
            expect(isTuck310190(variant)).toBe(false);
            if (row.t > 10) expect(validateParams(variant)).not.toEqual([]);
        }
    }
});

for (const [stock, row] of Object.entries(all).filter(([s]) => !greyed310190(s))) {
    it('310190 Manufacture ' + stock + ' exports the tuck, side flaps and rolled ends', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        expect(validateParams(p)).toEqual([]);
        if (/^corrugated-(bb|bc|ab|ac|aa|bcb|bac|baa|aca|aaa)$/.test(stock)) {
            const range = thicknessRange(source.params, material)!;
            expect(range.min).toBeLessThanOrEqual(t);
            expect(range.max).toBeGreaterThanOrEqual(t);
            expect(catalogueCaliper(fresh, stock, 1.5)).toBe(row.t);
            expect(catalogueCaliper(seed, stock, 1.5)).toBe(1.5);
        }
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([302, 202, 52, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(5); // measured re-inspection 2026-12-31, captured 5 restored
        expect(sheet.safePath).toBe('');
        expect(sheet.dxfBleed).toBe(true);
        expect(sheet.creasePaths).toHaveLength(16);
        const cuts = sampleSvg(row.cut), bleeds = sampleSvg(row.bleed);
        expect(cuts).toHaveLength(1);
        expect(cuts[0].closed).toBe(true);
        expect(bleeds).toHaveLength(1);
        expect(sheet.panels).toHaveLength(ids.length);
        expect(row.faces).toHaveLength(ids.length);
        for (const [i, id] of ids.entries()) {
            const actual = sheet.panels.find(q => q.id === id)!.polygon;
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(actual, ref), maxGap(ref, actual)), id).toBeLessThan(.02);
        }
        const inch = (n: number) => Number((n / 25.4).toFixed(4));
        const converted = generateDieline({ ...p, unit: 'in', length: inch(p.length), width: inch(p.width),
            depth: inch(p.depth), thickness: inch(p.thickness) });
        expect(dielineToDxf(converted)).toEqual(dielineToDxf(sheet));
        const ref = editorDxf(cuts, row.scores, bleeds, row.bleedMm);
        const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        proofs['310190/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'tuck310190Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.TUCK_GRADE_REPORT) writeFileSync(process.env.TUCK_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
