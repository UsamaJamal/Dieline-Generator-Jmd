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
import { extractPart, generateDieline, newBoxParams } from './index';
import grades from './reference/gift-sleeve-128022-editor-grades.json';
import { sheetBoxes } from './result';
import { giftSleeve128022Grade } from './styles/giftSleeve128022Profile';

const slug = 'gift-sleeve-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};
const parts = ['drawer', 'sleeve'] as const;
const ids = [
    'base', 'wall-left', 'rim-left', 'inner-left', 'tab-left', 'wall-right', 'rim-right', 'inner-right', 'tab-right',
    'rim-back', 'inner-back', 'tab-back', 'ear-back-left', 'ear-back-right',
    'rim-front', 'inner-front', 'tab-front', 'ear-front-left', 'ear-front-right',
    'sleeve-top', 'sleeve-back', 'sleeve-front', 'sleeve-bottom', 'sleeve-glue',
    'wall-back', 'gusset-back-left', 'gusset-left-back', 'gusset-back-right', 'gusset-right-back',
    'wall-front', 'gusset-front-left', 'gusset-left-front', 'gusset-front-right', 'gusset-right-front',
];

it('128022 limits the measured stocks to matching settings and preserves saved drawings', () => {
    expect(choices).toHaveLength(20);
    expect(choices.map(c => c.value).sort()).toEqual([...Object.keys(grades), 'white-350g'].sort());
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(giftSleeve128022Grade(p)).toEqual({
            t: row.t, bleedMm: row.bleedMm, bleed: row.bleed, back: row.back,
            walls: row.faces.length === 30 ? row.faces.slice(24) : [],
            wallStart: Number((row.back.y - row.scores[22][1]).toFixed(8)),
            details: row.details, ears: [12, 13, 17, 18].map(i => row.faces[i]),
        });
        if (stock.endsWith('-custom')) expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
        expect(resolveFlaps(p)).toMatchObject({ ...row.details, bleed: row.bleedMm });
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 303 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { shoulder: 9 } },
        ]) expect(giftSleeve128022Grade(variant)).toBeUndefined();
    }
});

for (const [stock, row] of Object.entries(grades)) {
    it('128022 Manufacture ' + stock + ' exports the sleeve and drawer individually and on the combined sheet', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, material: 'white-350g', source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawer');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([200.6, 110.6, 51, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        const board = stock.startsWith('corrugated-');
        expect(sheet.creasePaths).toHaveLength(board ? 28 : 32);
        expect(row.scores).toHaveLength(board ? 28 : 36);
        const [x, y, u, v] = row.centerMarker;
        const top = sampleSvg(row.faces[19])[0].points;
        expect(Math.hypot(u - x, v - y)).toBeCloseTo(.000001, 9);
        expect((top[0].x + top[2].x) / 2).toBeCloseTo(x, 6);
        expect((top[0].y + top[2].y) / 2).toBeCloseTo(y, 6);
        const cuts = sampleSvg(row.cut), bleeds = sampleSvg(row.bleed);
        expect(cuts.filter(c => c.closed)).toHaveLength(2);
        expect(cuts.filter(c => !c.closed)).toHaveLength(board ? 4 : 8);
        expect(bleeds).toHaveLength(2);
        const faceIds = board ? [...ids.slice(0, 24), 'wall-back', 'wall-front',
            'gusset-back-left', 'gusset-back-right', 'gusset-front-left', 'gusset-front-right'] : ids;
        expect(row.faces).toHaveLength(faceIds.length);
        expect(sheet.panels).toHaveLength(faceIds.length);
        for (const [i, id] of faceIds.entries()) {
            const actual = sheet.panels.find(q => q.id === id)!.polygon;
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(actual, ref), maxGap(ref, actual)), id).toBeLessThan(.02);
        }
        const ref = editorDxf(cuts, row.scores, bleeds, row.bleedMm);
        const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
        const boxes = sheetBoxes(sheet);
        for (const [i, part] of parts.entries()) {
            const inside = (x: number) => (x > row.parts[0][0] + 10) === (part === 'sleeve');
            const source = editorDxf(cuts.filter(c => inside(c.points[0].x)), row.scores.filter(s => inside(s[0])), [bleeds[i]], row.bleedMm);
            const box = boxes.find(b => b.part === part)!;
            expect(box.x).toBeCloseTo(i ? row.parts[0][0] + 20 : 0, 5);
            expect(box.y).toBeCloseTo(i ? row.sleeveY : 0, 5);
            const piece = extractPart(sheet, part);
            const one = layersFor(source, dielineToDxf(piece), row.parts[i][0], row.parts[i][1]);
            for (const name of Object.keys(one)) maxErrorMm[name] = Math.max(one[name], maxErrorMm[name]);
        }
        proofs['128022/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'giftSleeve128022Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.SLEEVE_GRADE_REPORT) writeFileSync(process.env.SLEEVE_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
