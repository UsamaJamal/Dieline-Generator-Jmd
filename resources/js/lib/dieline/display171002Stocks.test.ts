import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { layersFor } from './foldingEditorChecks';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import drawings from './reference/display-171002-manufacture.json';
import { display171002Stock } from './styles/display171002Stock';

const slug = 'display-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceOrder = [
    'base', 'front', 'back', 'right', 'left', 'corner-front-right', 'corner-front-left',
    'corner-back-right', 'corner-back-left', 'inner-front', 'inner-back', 'front-band', 'back-band',
];
const proofs: Record<string, unknown> = {};
it('171002 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('171002 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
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
    expect(input).toEqual([250, 150, 120, row.t]);

    const sheet = generateDieline(params);
    expect(display171002Stock(params)?.t).toBe(row.t);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    const openLocks = row.faces.length === 11;
    expect(row.scores).toHaveLength(openLocks ? 14 : 16);
    expect(sheet.panels).toHaveLength(openLocks ? 11 : 13);
    expect(sheet.panels).toHaveLength(row.faces.length);
    // The base slots are separate hole polygons in the local generator.
    for (const [i, face] of row.faces.entries()) {
        if (!openLocks && i === 0) continue;
        const panel = sheet.panels.find(p => p.id === faceOrder[i])!;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(panel.polygon, original), maxGap(original, panel.polygon)), panel.id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(bleed).toHaveLength(1);
    const holes = sheet.panels.find(p => p.id === 'base')!.holes ?? [];
    expect(holes).toHaveLength(openLocks ? 0 : 4);
    expect(cuts).toHaveLength(5);
    expect(cuts[0].closed).toBe(true);
    expect(cuts.slice(1).every(path => path.closed === !openLocks)).toBe(true);
    const remaining = new Set(holes);
    for (const path of cuts.slice(1).filter(c => c.closed)) {
        const match = [...remaining].find(h => Math.max(maxGap(path.points, h), maxGap(h, path.points)) < .02);
        expect(match, stock + ' locking slot').toBeDefined();
        remaining.delete(match!);
    }
    expect(remaining.size).toBe(0);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    proofs['171002/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'display171002Stocks.test.ts', maxErrorMm,
    };
});

it('171002 keeps the separate archive, saved geometry and edited settings intact', () => {
    const archive = { ...seed, length: 312, width: 202, depth: 101 };
    expect(catalogueMeasurement(archive, slug)).toBeUndefined();
    expect(generateDieline(archive).overallSize).toEqual({ width: 404, height: 629 });
    expect(catalogueMeasurement(seed, 'other')).toBeUndefined();
    const measured = drawingForMaterial({ ...fresh, thickness: 1.5 }, 'corrugated-e');
    const stock = generateDieline(measured);
    for (const bleed of [0, 4]) {
        const changed = generateDieline({ ...measured, flapSizes: { bleed } });
        expect(changed.bleed).toBe(bleed);
        expect(changed.cutPath).toBe(stock.cutPath);
        expect(changed.creasePaths).toEqual(stock.creasePaths);
        expect(changed.bleedPath).not.toBe(stock.bleedPath);
    }
    for (const change of [{ width: 152 }, { thickness: .29 }, { flapSizes: { cornerFlap: 52 } }]) {
        const edited = { ...measured, ...change };
        expect(generateDieline(edited)).toEqual(generateDieline({ ...edited, measuredPaperPreset: undefined }));
    }
});

afterAll(() => {
    const file = process.env.DISPLAY_171002_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
