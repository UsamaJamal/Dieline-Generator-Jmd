import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { covered310270Stock } from './styles/covered310270Profile';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import defaultE from './reference/insert-covered-310270-editor.json';
import profiles from './reference/insert-covered-310270-stocks.json';

const slug = 'custom-dimensions-inserts-dividers-full-covered';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceIds = [
    'base', 'end-left-band', 'end-left-strip', 'end-left-wall', 'end-right-band', 'end-right-strip',
    'end-right-wall', 'wall-1', 'wall-2', ...[1, 2].flatMap(n => ['cover-' + n,
        ...['left', 'right'].flatMap(side => ['band', 'top', 'inner', 'foot'].map(q => ['cover', n, side, q].join('-')))]),
];

const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const original = defaultE['310270'];
const drawings = { ...profiles, 'corrugated-e': { ...original, t: original.input[3] } };
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('310270 covers every enabled picker grade', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('310270 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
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
    expect(input).toEqual([302, 202, 62, row.t]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(5);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.creasePaths).toHaveLength(30);
    expect(sheet.panels).toHaveLength(27);
    expect(row.scores).toHaveLength(30);
    expect(row.faces).toHaveLength(27);
    for (const [i, face] of row.faces.entries()) {
        const id = faceIds[i];
        const polygon = sheet.panels.find(p => p.id === id)!.polygon;
        const reference = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, reference), maxGap(reference, polygon)), id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts.map(c => c.closed)).toEqual([true, true, true, true, true]);
    const stockWidth = covered310270Stock(params)?.band ?? 4;
    for (const slot of cuts.slice(1)) {
        const xs = slot.points.map(p => p.x), ys = slot.points.map(p => p.y);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(stockWidth, 5);
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(40, 5);
    }
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const wings = sheet.panels.filter(p => p.id.endsWith('-inner'));
    expect(wings).toHaveLength(4);
    for (const wing of wings) expect(wing.creases).toHaveLength(1);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(row.w, 2);
        expect(size.height).toBeCloseTo(row.h, 2);
    }
    if (stock === 'corrugated-c') {
        const bytes = readFileSync('resources/js/fixtures/dielines/insert-full-covered-310270-302x202x62-c-flute-4mm-reference.dxf');
        expect(createHash('sha256').update(bytes).digest('hex')).toBe('28ab1f9e3b5b7eae02ac63bee99b9a48a2b79d28a3deb0dca7b9304fc4ecb6e2');
        const native = compareDielineDxf(bytes.toString('utf8'), dielineToDxf(sheet), .02);
        for (const layer of Object.values(native.layers) as Layer[]) {
            expect(layer.status).toBe('sampled match');
            expect(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm)).toBeLessThan(.001);
        }
    }
    const layers = result.layers as Record<string, Layer>;
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(max * 1e6) / 1e6];
    }));

    const saved = { ...params, measuredPaperPreset: undefined, measuredEditorStock: undefined };
    expect(generateDieline(saved).dxfBleed).toBeFalsy();
    for (const patch of [{ thickness: t + .01 }, { width: 211 }, { flapSizes: { bleed: 6 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
    proofs['310270/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg',
        test: 'covered310270Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.COVERED310270_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
