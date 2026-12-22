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
import drawings from './reference/carton-201010-editor.json';

const slug = 'half-slotted';
const seed = seeds[slug] as BoxParams;
const preset = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);

const proofs: Record<string, unknown> = {};
it('201010 covers each enabled stock with measured layers', () => {
    expect(grades).toHaveLength(18);
    expect(grades.filter(g => g.value.startsWith('corrugated-')).map(g => g.value).sort()).toEqual([
        'corrugated-b', 'corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n',
    ]);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('201010 compares %s against its selected drawing and exported DXF', { timeout: 45_000 }, (stock, row) => {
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
    expect(params.construction).toBe('corrugated');
    expect(params.measuredEditorStock).toBe(stock);
    expect(validateParams(params)).toEqual([]);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([300, 200, 150, row.t]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.safePath).toBeTruthy();
    expect(row.scores).toHaveLength(8);
    expect(row.faces).toHaveLength(9);
    expect(sheet.panels.filter(panel => panel.hinge)).toHaveLength(8);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(1);
    expect(bleed).toHaveLength(1);
    expect(row.dims.slice(0, 3)).toEqual([300, 150, 200]);
    if (row.dims.length === 5) expect(row.dims.slice(-2)).toEqual([row.h, row.w]);
    for (const axis of ['x', 'y'] as const) {
        const span = axis === 'x' ? row.w : row.h;
        expect(Math.min(...cuts[0].points.map(p => p[axis]))).toBe(0);
        expect(Math.max(...cuts[0].points.map(p => p[axis]))).toBeCloseTo(span, 4);
        expect(Math.max(...bleed[0].points.map(p => p[axis]))).toBeCloseTo(span + 2 * row.bleedMm, 4);
    }
    expect(sheet.panels).toHaveLength(9);
    expect(sheet.panels.some(panel => panel.id.startsWith('top-'))).toBe(false);
    for (const face of row.faces) {
        const points = sampleSvg(face)[0].points;
        const matches = sheet.panels.filter(({ polygon }) =>
            maxGap(points, polygon) <= .02 && maxGap(polygon, points) <= .02);
        expect(matches).toHaveLength(1);
    }
    const fields = flapFields(params);
    const lower = Math.min(...row.scores.filter(a => a[1] === a[3]).map(a => a[1]));
    expect(fields.flapMain.value).toBeCloseTo(row.h - 150, 2);
    expect(fields.flapSide.value).toBeCloseTo(row.h - lower, 2);
    expect(fields.foldOffset.value).toBeCloseTo(150 - lower, 2);
    const tips = cuts[0].points.filter(p => p.y === row.h).map(p => p.x).sort((a, b) => a - b);
    expect(fields.slot.value).toBeCloseTo(tips[2] - tips[1], 2);
    expect(fields.glue.value).toBeCloseTo(Math.min(...row.scores.map(a => Math.min(a[0], a[2]))), 2);
    const glueTop = Math.min(...cuts[0].points.filter(p => p.x === 0).map(p => p.y));
    expect(fields.glueAngle.value).toBeCloseTo(Math.atan2(glueTop, fields.glue.value) * 180 / Math.PI, 3);
    expect(fields.bleed.value).toBe(row.bleedMm);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    for (const patch of [{ measuredPaperPreset: undefined }, { thickness: t + .01 }, { width: 211 }, { flapSizes: { bleed: 6 } }]) {
        const changed = { ...params, ...patch };
        expect(isEditorCarton(changed, stock)).toBe(false);
        expect(generateDieline(changed)).toEqual(generateDieline({ ...changed, measuredPaperPreset: undefined }));
    }
    store.setMaterial('corrugated-b', 3);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected a parametric carton');
    expect(isManufactureTemplate(restored.source.params, restored.material)).toBe(true);
    expect(generateDieline(drawingForMaterial(restored.source.params, restored.material)).overallSize)
        .toEqual({ width: 1044, height: 251 });
    proofs['201010/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'halfSlotted201010Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.HALFSLOTTED201010_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
