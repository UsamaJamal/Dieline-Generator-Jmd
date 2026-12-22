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
import grades from './reference/four-corner-120100-editor.json';
import { isFourCorner120100 } from './styles/fourCorner120100Profile';

const slug = 'four-corner-tray';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};
const ids = ['base', 'back', 'front', 'tab-back-left', 'tab-back-right', 'tab-front-left', 'tab-front-right', 'right', 'left'];
const faceIndices = [0, 1, 2, 7, 8, 9, 10, 11, 12];

it('120100 retains manual calipers, changed sizes and unmarked designs', () => {
    expect(choices).toHaveLength(20);
    expect(choices.some(c => c.value === 'corrugated-a')).toBe(false);
    expect(choices.map(c => c.value).sort()).toEqual([...Object.keys(grades), 'corrugated-e'].sort());
    expect(isFourCorner120100(fresh, 'unmeasured-stock')).toBe(false);
    expect(generateDieline(drawingForMaterial(fresh, 'unmeasured-stock'))).toEqual(generateDieline(seed));
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(isFourCorner120100(p)).toBe(true);
        expect(resolveFlaps(p)).toMatchObject({
            tab: row.tab, slotRadius: row.radius, foldOffset: row.offset, bleed: row.bleedMm,
        });
        expect(row.annotation + row.extra).toBeCloseTo(row.w, 6);
        if (stock.endsWith('-custom')) expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 303 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { bleed: 3 } },
        ]) {
            expect(isFourCorner120100(variant)).toBe(false);
        }
    }
});

for (const [stock, row] of Object.entries(grades)) {
    it('120100 Manufacture ' + stock + ' exports the rounded corners, wall creases and diagonals', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        expect(validateParams(p)).toEqual([]);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([180, 120, 50, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        expect(sheet.creasePaths).toHaveLength(8);
        expect(sheet.solidCreasePaths).toHaveLength(4);
        const cuts = sampleSvg(row.cut), bleeds = sampleSvg(row.bleed);
        expect(cuts).toHaveLength(1);
        expect(cuts[0].closed).toBe(true);
        expect(bleeds).toHaveLength(1);
        expect(sheet.panels).toHaveLength(ids.length);
        expect(row.faces).toHaveLength(13);
        // The editor splits each long wall along both diagonal folds.
        // Compare the joined wall here and all four scores in the DXF below.
        const faces = row.faces.map(path => sampleSvg(path)[0].points);
        const merged = [1, 2].map((index, side) => {
            const wall = faces[index];
            const triangles = faces.slice(3 + side * 2, 5 + side * 2);
            const minX = Math.min(...wall.map(p => p.x)), maxX = Math.max(...wall.map(p => p.x));
            const y = side ? 220 : 0;
            const left = triangles[0].find(p => p.x === minX && p.y === y)!;
            const right = triangles[1].find(p => p.x === maxX && p.y === y)!;
            return side ? [wall[0], wall[1], right, ...wall.slice(2, -1), left] : [wall[0], left, ...wall.slice(1, -2), right, wall.at(-2)!];
        });
        for (const [i, id] of ids.entries()) {
            const actual = sheet.panels.find(q => q.id === id)!.polygon;
            const ref = merged[i - 1] ?? faces[faceIndices[i]];
            expect(Math.max(maxGap(actual, ref), maxGap(ref, actual)), id).toBeLessThan(.02);
        }
        const inch = (n: number) => Number((n / 25.4).toFixed(4));
        const converted = generateDieline({ ...p, unit: 'in', length: inch(p.length), width: inch(p.width),
            depth: inch(p.depth), thickness: inch(p.thickness) });
        expect(dielineToDxf(converted)).toEqual(dielineToDxf(sheet));
        const ref = editorDxf(cuts, row.scores, bleeds, row.bleedMm);
        const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        proofs['120100/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'fourCorner120100Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.CORNER_GRADE_REPORT) writeFileSync(process.env.CORNER_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
