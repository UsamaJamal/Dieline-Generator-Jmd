import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import seeds from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { layersFor } from './foldingEditorChecks';
import { dielineToDxf } from '../export/dxf';
import { thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { area, generateDieline, newBoxParams, validateParams } from './index';
import { editorDxf, sampleSvg, maxGap } from './editorSvgReference';
import { svgPathToPolylines } from './svgPath';
import drawings from './reference/octagon-158080-editor.json';

const slug = 'octagon-flip-top';
const seed = seeds[slug] as BoxParams;
const preset = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const legacy = { ...preset, measuredPaperPreset: undefined };
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);
const proofs: Record<string, unknown> = {};

it('158080 supports all recorded stocks while preserving the archived E drawing', () => {
    expect(grades).toHaveLength(18);
    expect(grades.map(g => g.value).sort()).toEqual(Object.keys(drawings).sort());
    expect(generateDieline(drawingForMaterial(preset, 'corrugated-e'))).toEqual(generateDieline(legacy));
    expect(validateParams(drawingForMaterial(legacy, 'corrugated-custom'))).not.toEqual([]);
    expect(validateParams(drawingForMaterial(preset, 'corrugated-a'))).not.toEqual([]);
});

// Independent Info-panel totals check the four very short paper score runs.
it('158080 matches the crease lengths shown by the signed-in editor', () => {
    const info = {
        'white-210g': 1877.11, 'white-250g': 1876.47, 'white-300g': 1879.91,
        'kraft-custom': 1879.27, 'corrugated-e': 2327.90, 'corrugated-b': 2364.72,
    };
    for (const [key, expected] of Object.entries(info)) {
        const stock = key as keyof typeof drawings;
        const params = drawingForMaterial({ ...preset, thickness: drawings[stock].t }, stock);
        const { creasePaths } = generateDieline(params);
        const lengths = creasePaths.flatMap(svgPathToPolylinesForScore);
        expect(lengths).toHaveLength(34);
        expect(lengths.reduce((sum, n) => sum + n, 0)).toBeCloseTo(expected, 2);
        expect(lengths.filter(n => n < .001)).toHaveLength(stock.startsWith('corrugated-') ? 0 : 4);
    }
});

function svgPathToPolylinesForScore(path: string) {
    return svgPathToPolylines(path).map(({ pts: [a, b] }) => Math.hypot(b.x - a.x, b.y - a.y));
}

it.each(Object.entries(drawings))('158080 compares %s in the editor and DXF', { timeout: 60_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: preset } });
    const t = catalogueCaliper(preset, stock, grade.thicknessMm);
    if (t == null) throw new Error('Missing thickness for ' + stock);
    expect(t).toBe(row.t);
    expect(thicknessRange(preset, stock)).toMatchObject({ min: t, max: t, fixed: true });
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric octagon');
    expect(material).toBe(stock);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([250, 250, 50, row.t]);
    expect(validateParams(params)).toEqual([]);
    expect(validateParams({ ...params, thickness: row.t + .01 })).not.toEqual([]);
    expect(validateParams({ ...params, length: 251 })).not.toEqual([]);
    expect(validateParams({ ...params, flapSizes: { lockLength: 12 } })).not.toEqual([]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.safePath).toBeTruthy();
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toEqual(generateDieline(legacy).panels);
    const hidden = generateDieline({ ...params, flapSizes: { bleed: 0 } });
    expect(hidden.cutPath).toBe(sheet.cutPath);
    expect(hidden.bleedPath).toBe('');
    expect(hidden.dxfBleed).toBe(false);
    const converted = {
        ...params, unit: 'in' as const, length: 9.8425, width: 9.8425, depth: 1.9685, thickness: +(row.t / 25.4).toFixed(4),
    };
    expect(generateDieline(converted).cutPath).toBe(sheet.cutPath);
    const cuts = sampleSvg(row.cut);
    const exported = svgPathToPolylines(sheet.cutPath);
    expect(exported).toHaveLength(14);
    expect(exported[0].closed).toBe(true);
    expect(exported.slice(1, 10).every(c => !c.closed)).toBe(true);
    expect(exported.slice(10).map(c => c.closed)).toEqual(cuts.slice(10).map(c => c.closed));
    expect(row.scores).toHaveLength(34);
    expect(row.faces).toHaveLength(30);
    // The archive represents the thumb as a slit, while the editor draws a separate mask.
    if (stock !== 'corrugated-e') {
        const panels = sheet.flatPanels!;
        expect(panels).toHaveLength(30);
        expect(new Set(panels.map(p => p.id)).size).toBe(30);
        for (const [i, face] of row.faces.entries()) {
            const original = sampleSvg(face)[0].points;
            const polygon = panels[i].polygon;
            expect(Math.max(maxGap(polygon, original), maxGap(original, polygon))).toBeLessThan(.02);
        }
        const holes = exported.slice(10).filter(c => c.closed).reduce((sum, c) => sum + area(c.pts), 0);
        const net = area(exported[0].pts) - holes;
        const flatArea = panels.reduce((sum, p) => sum + area(p.polygon), 0);
        expect(Math.abs(net - flatArea)).toBeLessThan(.01);
    }
    const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const maxErrorMm = layersFor(ref, dielineToDxf(sheet), row.w, row.h);
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected a parametric octagon');
    expect(generateDieline(drawingForMaterial(restored.source.params, restored.material))).toEqual(generateDieline(legacy));
    if (stock !== 'corrugated-e') proofs['158080/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'octagon158080Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.OCTAGON158080_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
