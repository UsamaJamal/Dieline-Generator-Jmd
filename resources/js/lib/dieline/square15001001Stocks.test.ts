import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import { intersect } from './geometry';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import defaultE from './reference/square-15001001-editor.json';
import profiles from './reference/square-15001001-stocks.json';

const slug = 'open-square-mailer-box';
const seed = added[slug] as BoxParams;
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
const drawings = { ...profiles, ...defaultE };
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('15001001 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(18);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it('15001001 keeps all four open paper locks when changing the bleed', () => {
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

it.each(Object.entries(drawings))('15001001 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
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
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([150, 150, 50, row.t]);
    if ('details' in row) expect(resolveFlaps(params)).toMatchObject(row.details);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(5);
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
    // Four open clefts on paperboard. On flutes the editor draws each
    // rounded slot twice, while the local knife follows it once.
    expect(cuts).toHaveLength(rim ? 9 : 5);
    expect(sheet.panels.find(p => p.id === 'base')!.holes ?? []).toHaveLength(rim ? 4 : 0);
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
    for (const patch of [{ thickness: t + .01 }, { width: 175 }, { flapSizes: { cornerFlap: 52 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
    proofs['15001001/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'square15001001Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.SQUARE15001001_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
