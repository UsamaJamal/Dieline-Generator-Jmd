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
import { intersect } from './geometry';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './index';
import { layersFor } from './foldingEditorChecks';
import { flipInsert150170Details, flipInsert150170Samples, isFlipInsert150170 } from './styles/flipInsert150170Profile';

const slug = 'custom-dimensions-flip-top-boxes-rectangular-inserts';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};

const rolled = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'ear-back-left', 'ear-back-right', 'front', 'ear-front-left', 'ear-front-right',
    'insert', 'insert-left', 'insert-right', 'insert-back',
    'strip-left-top', 'ledge-left', 'strip-left-foot', 'door-left',
    'strip-right-top', 'ledge-right', 'strip-right-foot', 'door-right',
    'side-left-inner', 'side-right-inner', 'side-left-roll', 'side-right-roll', 'side-left', 'side-right', 'base',
];

const flat = [...rolled.slice(0, 26), 'base', 'side-left', 'side-right'];
const grades = Object.entries(flipInsert150170Samples).filter(([stock]) => stock !== 'corrugated-e');

it('150170 limits the measured drawings to their exact stock and Manufacture settings', () => {
    expect(choices.map(c => c.value).sort()).toEqual(Object.keys(flipInsert150170Samples).sort());
    for (const [stock, row] of grades) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(isFlipInsert150170(p)).toBe(true);
        const fields = resolveFlaps(p);
        for (const [key, value] of Object.entries(flipInsert150170Details(p)!)) {
            if (key !== 'linerDepth') expect(fields[key as keyof typeof fields], stock + ' ' + key).toBeCloseTo(value, 5);
        }
        if (stock.endsWith('-custom')) expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 314 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { linerRadius: 7 } },
        ]) expect(isFlipInsert150170(variant)).toBe(false);
    }
});

it('150170 changes the print margin without modifying cuts or scores', () => {
    const p = drawingForMaterial({ ...fresh, thickness: .27 }, 'white-210g');
    const sheet = generateDieline(p);
    const noBleed = generateDieline({ ...p, flapSizes: { bleed: 0 } });
    expect(noBleed.cutPath).toBe(sheet.cutPath);
    expect(noBleed.creasePaths).toEqual(sheet.creasePaths);
    expect(noBleed.bleedPath).toBe('');
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
    const manual = generateDieline({ ...p, flapSizes: { bleed: 4 } });
    expect(manual.cutPath).toBe(sheet.cutPath);
    expect(manual.bleedPath).not.toBe(sheet.bleedPath);
    expect(dielineToDxf(manual)).toContain('\n8\nBLEED\n');
    const edited = { ...p, flapSizes: { linerRadius: 8 } };
    expect(generateDieline(edited)).toEqual(generateDieline({ ...edited, measuredPaperPreset: undefined }));
});

for (const [stock, row] of grades) {
    it('150170 Manufacture ' + stock + ' exports matching knife, scores and bleed', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([313, 202, 62, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        const rim = row.faces.length === 31;
        const order = rim ? rolled : flat;
        expect(sheet.panels).toHaveLength(order.length);
        expect(sheet.creasePaths).toHaveLength(rim ? 38 : 36);
        expect(row.scores).toHaveLength(sheet.creasePaths.length);
        expect(sheet.safePath).toBeTruthy();
        for (const [i, id] of order.entries()) {
            const panel = sheet.panels.find(q => q.id === id)!;
            const ref = sampleSvg(row.faces[i])[0].points;
            const actual = id === 'base' && panel.holes
                ? intersect([panel.polygon, ...panel.holes], [panel.polygon])[0] : panel.polygon;
            expect(Math.max(maxGap(ref, actual), maxGap(actual, ref)), id).toBeLessThan(.02);
        }
        const hole = sheet.panels.find(q => q.id === 'insert')!.holes!;
        expect(hole).toHaveLength(1);
        expect(sheet.panels.find(q => q.id === 'base')!.holes?.length ?? 0).toBe(rim ? 4 : 0);
        const cuts = sampleSvg(row.cut), paths = sampleSvg(sheet.cutPath);
        expect(paths).toHaveLength(16);
        expect(cuts.map(c => c.closed)).toEqual(paths.map(c => c.closed));
        expect(paths.filter(c => c.closed)).toHaveLength(rim ? 7 : 3);
        expect(bounds(hole).width).toBeCloseTo(bounds([sheet.panels.find(q => q.id === 'door-right')!.polygon,
            sheet.panels.find(q => q.id === 'door-left')!.polygon]).width, 3);
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const maxErrorMm = layersFor(reference, dielineToDxf(sheet), row.w, row.h);
        proofs['150170/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'flipInsert150170Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.FLIP_GRADE_REPORT) writeFileSync(process.env.FLIP_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
