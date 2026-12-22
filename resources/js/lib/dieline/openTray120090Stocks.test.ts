import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, drawingForMaterial } from './catalogueMeasurements';
import { flapFields } from './flaps';
import { generateDieline, newBoxParams } from './index';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import { freshOpenTrayFactoryParams, isMeasuredOpenTraySelection, measuredOpenTrayEditorSheet } from './openTrayEditorSheet';
import original from './reference/open-tray-120090-editor.json';
import profiles from './reference/open-tray-120090-stocks.json';

const slug = 'tray';
const seed = snapshot.products.tray as BoxParams;
const preset = newBoxParams(freshOpenTrayFactoryParams(seed, slug, slug, true)!);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);
const drawings = { ...profiles, 'corrugated-n': original };
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('120090 covers each enabled stock with measured layers', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('120090 compares %s against its selected drawing and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-n', source: fresh() });
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric tray');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isMeasuredOpenTraySelection(source, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([306, 201, 51.5, row.t]);
    const ordinary = generateDieline(params);
    const sheet = measuredOpenTrayEditorSheet(source, stock, ordinary, slug, false)!;
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(row.scores).toHaveLength(14);
    expect(row.faces).toHaveLength(15);
    const regions = sheet.panels.map(panel => panel.polygon);
    expect(sheet.panels).not.toBe(ordinary.panels);
    expect(sheet.safePath).toBeTruthy();
    expect(regions).toHaveLength(15);
    for (const [i, path] of row.faces.entries()) {
        const ref = sampleSvg(path)[0].points;
        const gap = Math.min(...regions.map(poly => Math.max(maxGap(poly, ref), maxGap(ref, poly))));
        expect(gap, 'flat region ' + i).toBeLessThan(.02);
    }
    const fields = flapFields(params);
    expect(fields.trayFlap.value).toBe(80);
    expect(fields.trayRim.value).toBeCloseTo(row.scores[4][0] - row.scores[5][0], 3);
    expect(fields.trayInnerInset.value).toBeCloseTo(row.scores[5][3] - 51.5, 3);
    expect(fields.trayFoldOffset.value).toBeCloseTo(row.scores[10][0] - row.scores[0][0], 3);
    expect(fields.bleed.value).toBe(row.bleedMm);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    const actual = sampleSvg(sheet.cutPath);
    expect(actual).toHaveLength(1);
    expect(actual[0].closed).toBe(true);
    expect(maxGap(cuts[0].points, actual[0].points)).toBeLessThan(.02);
    expect(maxGap(actual[0].points, cuts[0].points)).toBeLessThan(.02);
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
    expect(measuredOpenTrayEditorSheet(source, stock, ordinary, slug, true)).toBeUndefined();
    expect(measuredOpenTrayEditorSheet(source, stock, ordinary, 'other', false)).toBeUndefined();
    expect(measuredOpenTrayEditorSheet(JSON.parse(JSON.stringify(source)), stock, ordinary, slug, false)).toBeUndefined();
    for (const patch of [{ thickness: t + .01 }, { width: 211 }, { flapSizes: { bleed: 6 } }]) {
        const changed = { ...source, params: { ...source.params, ...patch } };
        expect(measuredOpenTrayEditorSheet(changed, stock, ordinary, slug, false)).toBeUndefined();
    }
    store.setMaterial('corrugated-n', 1);
    const restored = useEditorStore.getState().design;
    expect(isMeasuredOpenTraySelection(restored.source, restored.material)).toBe(true);
    proofs['120090/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'openTray120090Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.OPENTRAY120090_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
