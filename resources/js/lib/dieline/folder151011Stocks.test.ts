import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { layersFor } from './foldingEditorChecks';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import drawings from './reference/folder-151011-manufacture.json';

const slug = 'five-panel-folder';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceOrder = [
    'back', 'base', 'front', 'lid', 'lid-front', 'back-left', 'back-right',
    'left', 'right', 'front-left', 'front-right', 'lid-left', 'lid-right',
];
const proofs: Record<string, unknown> = {};
it('151011 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(20);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('151011 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-b', source: { kind: 'parametric', params: fresh } });
    // The custom selector must reset the previous B flute to 1.5 mm.
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([400, 120, 80, row.t]);

    const sheet = generateDieline(params);
    const settings = resolveFlaps(params);
    expect(settings.cornerFlap).toBe(60);
    expect(settings.slotRadius).toBeCloseTo(Number(/A([0-9.]+),/.exec(row.cut)![1]), 5);
    expect(settings.foldOffset).toBeCloseTo(row.scores[0][0] - 80, 5);
    expect(settings.lidDepth).toBeCloseTo(row.scores[10][1] - 280, 5);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(row.scores).toHaveLength(12);
    expect(row.faces).toHaveLength(13);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toHaveLength(row.faces.length);
    for (const [i, face] of row.faces.entries()) {
        const id = faceOrder[i];
        const polygon = sheet.panels.find(p => p.id === id)!.polygon;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(1);
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    proofs['151011/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'folder151011Stocks.test.ts', maxErrorMm,
    };
});

it('151011 keeps the separate archive, saved geometry and edited settings intact', () => {
    const archive = { ...seed, length: 300, width: 200, depth: 50 };
    expect(catalogueMeasurement(archive, slug)).toBeUndefined();
    expect(catalogueMeasurement(seed, 'other')).toBeUndefined();
    const white = drawingForMaterial({ ...fresh, thickness: .27 }, 'white-210g');
    const stock = generateDieline(white);
    for (const bleed of [0, 3]) {
        const changed = generateDieline({ ...white, flapSizes: { bleed } });
        expect(changed.bleed).toBe(bleed);
        expect(changed.cutPath).toBe(stock.cutPath);
        expect(changed.creasePaths).toEqual(stock.creasePaths);
        expect(changed.bleedPath).not.toBe(stock.bleedPath);
    }
    for (const change of [{ width: 130 }, { thickness: .29 }, { flapSizes: { cornerFlap: 52 } }]) {
        const edited = { ...white, ...change };
        expect(generateDieline(edited)).toEqual(generateDieline({ ...edited, measuredPaperPreset: undefined }));
    }
});

afterAll(() => {
    const file = process.env.FOLDER_STOCKS_151011_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
