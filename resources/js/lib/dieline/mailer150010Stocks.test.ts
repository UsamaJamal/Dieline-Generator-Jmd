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
import { freshEditorProductSource, measuredMailerEditorSheet } from './mailer150010Proof';
import { mailerFlapSpecs } from './mailerFlaps';
import { intersect } from './geometry';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import drawings from './reference/mailer-150010-inner.json';

const slug = 'mailer-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'ear-back-left', 'ear-back-right', 'front', 'ear-front-left', 'ear-front-right',
    'side-left-inner', 'side-right-inner', 'side-left-roll', 'side-right-roll', 'side-left', 'side-right', 'base',
];
const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('150010 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it('150010 keeps all four open paper locks when changing the bleed', { timeout: 45_000 }, () => {
    const params = drawingForMaterial({ ...fresh, thickness: .27 }, 'white-210g');
    const original = generateDieline(params);
    for (const bleed of [0, 6]) {
        const sheet = generateDieline({ ...params, flapSizes: { bleed } });
        expect(sheet.cutPath).toBe(original.cutPath);
        expect(sheet.creasePaths).toEqual(original.creasePaths);
        expect(sheet.bleedPath).not.toBe(original.bleedPath);
        expect(sheet.bleed).toBe(bleed);
        expect(dielineToDxf(sheet).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

it.each(Object.entries(drawings))('150010 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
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
    expect(isManufactureTemplate(source.params, stock)).toBe(false);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([300, 200, 60, row.t]);

    const resultSheet = generateDieline(params);
    const editor = measuredMailerEditorSheet(freshEditorProductSource(source.params, slug, slug), material, resultSheet);
    const sheet = editor?.sheet ?? resultSheet;
    expect(sheet).toBe(resultSheet);
    expect(Object.fromEntries(Object.entries(mailerFlapSpecs(params)).map(([k, spec]) => [k, spec.value]))).toMatchObject(row.details);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    const rim = row.faces.length === 19;
    expect(row.scores).toHaveLength(rim ? 22 : 20);
    expect(row.faces).toHaveLength(rim ? 19 : 17);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toHaveLength(row.faces.length);
    const names = rim ? faceOrder : [...faceOrder.slice(0, 14), 'base', 'side-left', 'side-right'];
    for (const [i, face] of row.faces.entries()) {
        const id = names[i];
        const panel = sheet.panels.find(p => p.id === id)!;
        const polygon = panel.holes ? intersect([panel.polygon, ...panel.holes], [panel.polygon])[0] : panel.polygon;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(5);
    expect(sheet.panels.find(p => p.id === 'base')!.holes ?? []).toHaveLength(rim ? 4 : 0);
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
    expect(result.unsupportedReference).toEqual([]);
    expect(result.unsupportedCandidate).toEqual([]);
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

    proofs['150010/' + slug + '/' + stock] = {
        input, mode: 'Inner', bleed: row.bleedMm, source: 'editor-svg', test: 'mailer150010Stocks.test.ts', maxErrorMm,
    };
});

it('preserves unmarked designs, altered sizes and stock round trips', { timeout: 45_000 }, () => {
    expect(catalogueMeasurement({ ...seed, length: 315 }, slug)).toBeUndefined();
    expect(catalogueMeasurement(seed, 'mailer-other')).toBeUndefined();
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    const t = .27;
    store.setMaterial('white-210g', t);
    const params = drawingForMaterial({ ...fresh, thickness: t }, 'white-210g');
    const saved = { ...params, measuredPaperPreset: undefined };
    expect(generateDieline(saved).dxfBleed).toBeFalsy();
    for (const patch of [{ thickness: t + .01 }, { width: 175 }, { flapSizes: { mailerCorner: 52 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
});

afterAll(() => {
    const file = process.env.MAILER_STOCKS_150010_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
