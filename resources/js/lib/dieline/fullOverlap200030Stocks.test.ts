import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { layersFor } from './foldingEditorChecks';
import { isEditorCarton } from './styles/editorCartonProfile';
import { flapFields } from './flaps';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import { generateDieline, newBoxParams, validateParams } from './index';
import { editorDxf, sampleSvg, maxGap } from './editorSvgReference';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import drawings from './reference/carton-200030-editor.json';

const slug = 'full-overlap';
const seed = seeds[slug] as BoxParams;
const preset = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);

const proofs: Record<string, unknown> = {};
it('200030 covers each enabled stock with measured layers', () => {
    expect(grades).toHaveLength(27);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('200030 compares %s against its selected drawing and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-b', source: fresh() });
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric carton');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric carton');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([300, 200, 150, row.t]);
    expect(row.dims.slice(0, 3)).toEqual([300, 150, 200]);
    expect(isEditorCarton(params)).toBe(true);
    expect(validateParams(params)).toEqual([]);
    expect(isEditorCarton({ ...params, options: { window: true } })).toBe(false);
    expect(isEditorCarton({ ...params, thickness: row.t + .01 })).toBe(false);
    expect(isEditorCarton({ ...params, measuredPaperPreset: undefined })).toBe(false);
    expect(isEditorCarton({ ...params, width: 211 })).toBe(false);
    expect(isEditorCarton({ ...params, flapSizes: { bleed: 6 } })).toBe(false);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.safePath).toBeTruthy();
    expect(sheet.panels.filter(panel => panel.hinge)).toHaveLength(row.scores.length);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(sheet.panels).toHaveLength(13);
    expect(row.faces).toHaveLength(13);
    expect(row.scores).toHaveLength(12);
    const remaining = new Set(sheet.panels);
    for (const path of row.faces) {
        const mask = sampleSvg(path)[0].points;
        const panel = [...remaining].find(p => maxGap(p.polygon, mask) < .02 && maxGap(mask, p.polygon) < .02);
        expect(panel, path).toBeDefined();
        remaining.delete(panel!);
    }
    expect(remaining.size).toBe(0);
    const fields = flapFields(params);
    const top = row.scores.filter(a => a[1] === a[3] && a[1] < row.h / 2)
        .sort((a, b) => a[0] + a[2] - b[0] - b[2]);
    const lower = row.scores.filter(a => a[1] === a[3] && a[1] > row.h / 2)
        .sort((a, b) => a[0] + a[2] - b[0] - b[2]);
    const joint = row.scores.filter(a => a[0] === a[2]).map(a => a[0]);
    expect(fields.glue.value).toBeCloseTo(Math.min(...joint), 2);
    expect(fields.glueAngle.value).toBeCloseTo(15, 2);
    expect(fields.flapMain.value).toBeCloseTo(top[0][1], 2);
    expect(fields.flapSide.value).toBeCloseTo(top[1][1], 2);
    expect(fields.flapSideBottom.value).toBeCloseTo(row.h - lower[1][1], 2);
    expect(fields.slot.value).toBeCloseTo(Math.min(top[1][0], top[1][2]) - Math.max(top[0][0], top[0][2]), 2);
    expect(fields.foldOffset.value).toBeCloseTo(top[1][1] - top[0][1], 2);
    expect(fields.bleed.value).toBe(row.bleedMm);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    if (stock === 'corrugated-b') for (const patch of [{ measuredPaperPreset: undefined }, { thickness: t + .01 }, { width: 211 }, { flapSizes: { bleed: 6 } }]) {
        const changed = { ...params, ...patch };
        expect(isEditorCarton(changed, stock)).toBe(false);
        expect(generateDieline(changed)).toEqual(generateDieline({ ...changed, measuredPaperPreset: undefined }));
    }
    store.setMaterial('corrugated-b', 3);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected a parametric carton');
    expect(isManufactureTemplate(restored.source.params, restored.material)).toBe(true);
    proofs['200030/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'fullOverlap200030Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.FULL_OVERLAP_200030_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
