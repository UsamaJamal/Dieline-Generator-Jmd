import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { layersFor } from './foldingEditorChecks';
import { svgPathToPolylines } from './svgPath';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import { generateDieline, newBoxParams, validateParams } from './index';
import { editorDxf, sampleSvg, maxGap } from './editorSvgReference';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import drawings from './reference/insert-310016-editor.json';

const slug = 'box-insert';
const seed = seeds[slug] as BoxParams;
const preset = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);

const proofs: Record<string, unknown> = {};
it('310016 covers each enabled stock with measured layers', () => {
    expect(grades).toHaveLength(20);
    expect(grades.filter(g => g.value.startsWith('corrugated-')).map(g => g.value).sort()).toEqual([
        'corrugated-b', 'corrugated-be', 'corrugated-c', 'corrugated-custom', 'corrugated-e', 'corrugated-f', 'corrugated-n',
    ]);
    expect(seed.depth).toBe(30);
    expect(generateDieline(seed).overallSize).toEqual({ width: 240, height: 180 });
    expect(preset.depth).toBe(40);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('310016 compares %s against its selected drawing and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: fresh() });
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric insert');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric insert');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    expect(params.construction).toBe('folding');
    expect(validateParams(params)).toEqual([]);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([180, 120, 40, row.t]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.safePath).toBeTruthy();
    expect(row.scores).toHaveLength(4);
    expect(row.faces).toHaveLength(5);
    expect(sheet.panels.filter(panel => panel.hinge)).toHaveLength(4);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    // These are the openings cut into the top panel after Pacdora's stock adjustment.
    const holes = stock === 'corrugated-b' ? 3 : ['corrugated-c', 'corrugated-be'].includes(stock) ? 2 : 6;
    const output = svgPathToPolylines(sheet.cutPath);
    expect(cuts).toHaveLength(1 + holes);
    expect(output).toHaveLength(cuts.length);
    expect(output.every(contour => contour.closed)).toBe(true);
    expect((sheet.flatPanels ?? sheet.panels).find(panel => panel.id === 'base')?.holes).toHaveLength(holes);
    expect(bleed).toHaveLength(1);
    expect(row.dims.slice(0, 3)).toEqual([180, 40, 120]);
    if (row.dims.length === 5) expect(row.dims.slice(-2)).toEqual([row.h, row.w]);
    for (const axis of ['x', 'y'] as const) {
        const span = axis === 'x' ? row.w : row.h;
        expect(Math.min(...cuts[0].points.map(p => p[axis]))).toBe(0);
        expect(Math.max(...cuts[0].points.map(p => p[axis]))).toBeCloseTo(span, 4);
        expect(Math.max(...bleed[0].points.map(p => p[axis]))).toBeCloseTo(span + 2 * row.bleedMm, 4);
    }
    expect(sheet.panels).toHaveLength(5);
    for (const face of row.faces) {
        const points = sampleSvg(face)[0].points;
        const matches = (sheet.flatPanels ?? sheet.panels).filter(({ polygon }) =>
            maxGap(points, polygon) <= .02 && maxGap(polygon, points) <= .02);
        expect(matches).toHaveLength(1);
    }
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected a parametric insert');
    const reset = generateDieline(drawingForMaterial(restored.source.params, restored.material));
    expect(svgPathToPolylines(reset.cutPath)).toHaveLength(7);
    proofs['310016/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'insert310016Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.INSERT310016_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
