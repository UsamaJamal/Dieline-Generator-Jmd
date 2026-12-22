import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { intersect } from './geometry';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import defaultE from './reference/default-156216-editor.json';
import profiles from './reference/pizza-156216-editor.json';
import margins from './reference/pizza-156216-bleeds.json';

const slug = 'tuck-top-tray';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceOrder = [
    'lid-lip', 'lid-band', 'lid', 'back', 'base', 'front', 'left', 'right', 'lid-left', 'lid-right',
    'lid-left-top', 'lid-right-top', 'lid-left-bottom', 'lid-right-bottom', 'lid-rim', 'lid-rim-right',
];
const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const drawings = {
    ...profiles,
    'corrugated-e': { ...defaultE, w: defaultE.labels[1], h: defaultE.labels[0], faces: defaultE.panels },
};
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('156216 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
    expect(Object.keys(profiles).sort()).toEqual(Object.keys(margins).sort());
});

it.each(Object.entries(drawings))('156216 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    // The custom selector must reset a previous heavy flute to 1.5 mm.
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-a', 5);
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
    expect(input).toEqual([265, 267, 47, row.t]);
    const sheet = generateDieline(params);
    const margin = stock === defaultE.stock ? defaultE : margins[stock as keyof typeof margins];
    expect(margin.t).toBe(t);
    expect(margin.bleedMm).toBe(row.bleedMm);
    expect(sheet.bleed).toBe(5);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    const board = stock.startsWith('corrugated-');
    expect(row.scores).toHaveLength(board ? 21 : 19);
    expect(row.faces).toHaveLength(board ? 16 : 14);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toHaveLength(row.faces.length);
    for (const [i, face] of row.faces.entries()) {
        const id = faceOrder[i];
        const panel = sheet.panels.find(p => p.id === id)!;
        const polygon = panel.holes ? intersect([panel.polygon, ...panel.holes], [panel.polygon])[0] : panel.polygon;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(margin.bleed);
    expect(cuts).toHaveLength(11);
    // Outer knife and grip. The two lock openings are slots on corrugated
    // stock and open clefts on paperboard.
    expect(cuts.filter(p => p.closed)).toHaveLength(board ? 4 : 2);
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(row.w, 2);
        expect(size.height).toBeCloseTo(row.h, 2);
    }
    const layers = result.layers as Record<string, Layer>;
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(max * 1e6) / 1e6];
    }));

    const saved = { ...params, measuredPaperPreset: undefined };
    expect(generateDieline(saved).dxfBleed).toBeFalsy();
    for (const patch of [{ thickness: t + .01 }, { width: 270 }, { flapSizes: { standard: true, bleed: 5 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
    proofs['156216/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'pizza156216Editor.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.PIZZA156216_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
