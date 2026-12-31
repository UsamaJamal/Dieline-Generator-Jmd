import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, newBoxParams, resolveFlaps } from './index';
import { sheetBoxes } from './result';
import { pointInPolygon } from './geometry';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import defaultE from './reference/game-160160-editor.json';
import profiles from './reference/game-160160-stocks.json';

const slug = 'board-game-box-with-lid';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const tray = [
    'base', 'wall-back', 'inner-back', 'tab-back', 'end-back-left', 'end-back-right',
    'wall-front', 'inner-front', 'tab-front', 'end-front-left', 'end-front-right',
    'side-left', 'side-right', 'inner-left', 'inner-right', 'tab-left', 'tab-right',
    'corner-left-back', 'corner-right-back', 'corner-left-front', 'corner-right-front',
    'shoulder-back', 'shoulder-left', 'shoulder-right', 'shoulder-front',
];

const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const drawings = { ...profiles, ...defaultE };
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('160160 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it('160160 keeps the editor preview valid when switching between single and double scores', { timeout: 30_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    for (const [stock, row] of Object.entries(drawings)) {
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
        const params = drawingForMaterial(source.params, material);
        const sheet = generateDieline(params);
        expect(sheet.panels.length, stock).toBe(row.faces.length);
        for (const progress of [0, 0.5, 1]) {
            const parts = buildAssembly(params.style, sheet, progress, params.thickness);
            expect(parts.map(part => part.key), stock).toEqual(['base', 'lid']);
            for (const part of parts) {
                const box = pieceWorldBounds(part);
                expect(box.isEmpty(), stock).toBe(false);
                expect([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite), stock).toBe(true);
            }
        }
    }
});

it('160160 keeps both roll trays when changing the bleed', () => {
    const params = drawingForMaterial({ ...fresh, thickness: .27 }, 'white-210g');
    const original = generateDieline(params);
    for (const bleed of [0, 3]) {
        const sheet = generateDieline({ ...params, flapSizes: { bleed } });
        expect(sheet.cutPath).toBe(original.cutPath);
        expect(sheet.creasePaths).toEqual(original.creasePaths);
        expect(sheet.bleedPath).not.toBe(original.bleedPath);
        expect(sheet.bleed).toBe(bleed);
        expect(dielineToDxf(sheet).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

it.each(Object.entries(drawings))('160160 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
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
    expect(input).toEqual([361, 261, 52, row.t]);
    expect(resolveFlaps(params).partGap).toBe(20);
    if ('details' in row) expect(resolveFlaps(params)).toMatchObject(row.details);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(5);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    const count = row.faces.length / 2;
    expect([21, 25]).toContain(count);
    const names = tray.slice(0, count);
    const order = [...names, ...names.map(id => 'lid-' + id)];
    expect(sheet.panels).toHaveLength(count * 2);
    for (const [i, face] of row.faces.entries()) {
        const id = order[i];
        const polygon = sheet.panels.find(p => p.id === id)!.polygon;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const boxes = sheetBoxes(sheet);
    const [base, lid] = boxes;
    expect(boxes.map(box => box.part)).toEqual(['base', 'lid']);
    expect(lid.x - base.width).toBeCloseTo(20, 3);
    [params.length, params.depth, params.width, base.height, lid.height, base.width, lid.width]
        .forEach((size, i) => expect(size).toBeCloseTo(row.labels[i], 2));
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(2);
    expect(bleed).toHaveLength(2);
    // All sheets have a final one-nanometre mark. It lies in the scrap on
    // most stocks, but inside the lid tab on A. Preserve the raw reading
    // and serialize every score to the same four decimals as export/dxf.
    const [x, y, u, v] = row.scores.at(-1)!;
    expect(x).toBe(u);
    expect(v - y).toBeCloseTo(.000001, 9);
    expect(pointInPolygon({ x, y }, cuts[0].points)).toBe(false);
    expect(pointInPolygon({ x, y }, cuts[1].points)).toBe(stock === 'corrugated-a');
    const scores = row.scores.map(line => line.map(mm => Number(mm.toFixed(4))));
    expect(scores.slice(0, -1)).toEqual(row.scores.slice(0, -1));
    expect(scores.at(-1)).toEqual([x, y, x, y]);
    expect(scores).toHaveLength((count - 1) * 2 + 1);
    expect(sheet.creasePaths).toHaveLength(scores.length - 1);
    const maxErrorMm: Record<string, number> = {};
    function compare(ref: string, candidate: string, w: number, h: number) {
        const result = compareDielineDxf(ref, candidate, .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(w, 2);
            expect(size.height).toBeCloseTo(h, 2);
        }
        const layers = result.layers as Record<string, Layer>;
        for (const name of ['cut', 'crease', 'bleed']) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            maxErrorMm[name] = Math.max(maxErrorMm[name] ?? 0, Math.ceil(max * 1e6) / 1e6);
        }
    }
    const n = count - 1;
    for (const [i, box] of boxes.entries()) {
        const piece = extractPart(sheet, box.part!);
        expect(piece.creasePaths).toHaveLength(n);
        const subset = scores.slice(i * n, i * n + n);
        if (pointInPolygon({ x, y }, cuts[i].points)) subset.push(scores.at(-1)!);
        const ref = editorDxf([cuts[i]], subset, [bleed[i]], row.bleedMm);
        compare(ref, dielineToDxf(piece), box.width, box.height);
    }
    compare(editorDxf(cuts, scores, bleed, row.bleedMm), dielineToDxf(sheet), row.w, row.h);

    const saved = { ...params, measuredPaperPreset: undefined };
    expect(generateDieline(saved).dxfBleed).toBeFalsy();
    // Another size or thickness follows Pacdora, see customSize.test.ts.
    for (const patch of [{ flapSizes: { partGap: 18 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
    proofs['160160/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'game160160Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.GAME160160_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
