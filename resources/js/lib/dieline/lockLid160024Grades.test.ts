import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { resolveFlaps } from './flaps';
import { layersFor } from './foldingEditorChecks';
import { union } from './geometry';
import { extractPart, generateDieline, newBoxParams } from './index';
import grades from './reference/lock-lid-160024-editor-grades.json';
import { sheetBoxes } from './result';
import { lockLid160024Grade } from './styles/lockLid160024Profile';

const slug = 'box-with-lid';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};
const parts = ['base', 'lid'] as const;
const ids = parts.flatMap(part => {
    const face = ['side-left', 'side-right', 'wall-back', 'wall-front',
        'flap-back-left', 'flap-back-right', 'flap-front-left', 'flap-front-right'];
    return part === 'base' ? ['base', ...face] : ['lid-top', ...face.map(id => 'lid-' + id)];
});

it('160024 limits the measured stocks to matching settings and preserves saved drawings', () => {
    expect(choices.map(c => c.value).sort()).toEqual([...Object.keys(grades), 'corrugated-e'].sort());
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(lockLid160024Grade(p)).toEqual({ t: row.t, bleedMm: row.bleedMm, base: row.base, lid: row.lid });
        if (stock.endsWith('-custom')) expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
        expect(resolveFlaps(p)).toMatchObject({
            cornerFlap: row.base.flap, tab: row.base.tab, lockLength: row.base.tabHeight,
            tabRadius: row.base.tabRadius, tabTopRadius: row.base.topRadius, slitRadius: row.base.slitRadius,
            lidCornerFlap: row.lid.flap, lidTab: row.lid.tab, lidTabWidth: row.lid.tabHeight,
            lidTabRadius: row.lid.tabRadius, lidTabTopRadius: row.lid.topRadius, lidSlitRadius: row.lid.slitRadius,
            lidDepth: row.lid.height, foldOffset: row.base.offset, bleed: row.bleedMm,
        });
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, ...(stock.endsWith('-custom') ? [] : [{ ...p, thickness: row.t + .01 }]), { ...p, length: 303 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { cornerFlap: 75 } },
        ]) expect(lockLid160024Grade(variant)).toBeUndefined();
    }
});

for (const [stock, row] of Object.entries(grades)) {
    it('160024 Manufacture ' + stock + ' exports both trays individually and on the combined sheet', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([302, 302, 251, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        expect(sheet.creasePaths).toHaveLength(16);
        expect(row.scores[16]).toEqual([553, 251, 553, 251.001]);
        const cuts = sampleSvg(row.cut), bleeds = sampleSvg(row.bleed);
        expect(cuts.filter(c => c.closed)).toHaveLength(2);
        expect(cuts.filter(c => !c.closed && c.points.length > 2)).toHaveLength(8);
        expect(bleeds).toHaveLength(2);
        expect(row.faces).toHaveLength(ids.length);
        for (const [i, id] of ids.entries()) {
            const group = sheet.panels.filter(q => q.id === id || q.faceOf === id && q.id.includes('tab-'));
            const actual = union(group.map(q => q.polygon));
            expect(actual, id).toHaveLength(1);
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(actual[0], ref), maxGap(ref, actual[0])), id).toBeLessThan(.02);
        }
        const ref = editorDxf(cuts, row.scores, bleeds, row.bleedMm);
        const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        const boxes = sheetBoxes(sheet);
        for (const [i, part] of parts.entries()) {
            const inside = (x: number) => (x > row.parts[0][0] + 7.5) === (part === 'lid');
            const source = editorDxf(cuts.filter(c => inside(c.points[0].x)), row.scores.filter(s => inside(s[0])), [bleeds[i]], row.bleedMm);
            const box = boxes.find(b => b.part === part)!;
            expect(box.x).toBeCloseTo(i ? row.parts[0][0] + 15 : 0, 5);
            expect(box.y).toBeCloseTo((row.h - row.parts[i][1]) / 2, 5);
            const piece = extractPart(sheet, part);
            const one = layersFor(source, dielineToDxf(piece), row.parts[i][0], row.parts[i][1]);
            for (const name of Object.keys(one)) maxErrorMm[name] = Math.max(one[name], maxErrorMm[name]);
        }
        proofs['160024/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'lockLid160024Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.LID_GRADE_REPORT) writeFileSync(process.env.LID_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
