import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, area, signedArea, union, resolveFlaps, bounds } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/macaron-10263003-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'macaron-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const topology = [true, false, false, false, false, true];

it('keeps saved 10263003 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-macaron')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 61 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    expect(catalogueCaliper(seed, 'corrugated-n', .8)).toBe(.8);
    expect(catalogueCaliper(seed, 'corrugated-f', .9)).toBe(.9);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, length: 61 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, glue: 15 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, flapSizes: undefined },
    ]) {
        const before = generateDieline({ ...other, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable macaron stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).sort());
    expect(thicknessRange(fresh, 'corrugated-n')).toMatchObject({ min: .8, max: 1 });
    expect(thicknessRange(fresh, 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: true });
    expect(thicknessRange(fresh, 'corrugated-custom')).toMatchObject({ min: .8, max: 1 });
});

it('preserves a manual bleed change without changing the measured cut or scores', () => {
    const selected = drawingForMaterial({ ...fresh, thickness: 1 }, 'corrugated-f');
    const before = generateDieline(selected);
    const adjusted = generateDieline({ ...selected, flapSizes: { standard: true, bleed: 4 } });
    expect(adjusted.bleed).toBe(4);
    expect(adjusted.bleedPath).not.toBe(before.bleedPath);
    expect(adjusted.cutPath).toBe(before.cutPath);
    expect(adjusted.creasePaths).toEqual(before.creasePaths);
});

for (const [stock, row] of Object.entries(profiles)) {
    it('10263003 Manufacture ' + stock + ' exports the measured two closed paths, four slits, twelve scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Macaron must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params).bleed).toBe(row.bleedMm);
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 60, 60, 180, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.panels).toHaveLength(13);
        expect(sheet.panels.flatMap(p => p.holes ?? [])).toHaveLength(1);
        expect(sheet.panels.flatMap(p => p.slits ?? [])).toHaveLength(4);
        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(cuts.map(p => p.closed)).toEqual(topology);
        expect(traced.map(p => p.closed)).toEqual(topology);
        expect(row.scores).toHaveLength(12);
        expect(sheet.creasePaths).toHaveLength(12);

        // The assembled net must contain exactly one front window, with no
        // duplicated panel area, even at the rounded dust flap corners.
        const faces = sheet.panels.map(p => p.polygon);
        const total = faces.reduce((sum, polygon) => sum + area(polygon), 0);
        const net = union(faces).reduce((sum, polygon) => sum + signedArea(polygon), 0);
        expect(Math.abs(total - Math.abs(net))).toBeLessThan(.01);
        expect(Math.abs(total - area(traced[0].pts))).toBeLessThan(.01);
        const tree = buildFoldTree(sheet.panels);
        const originalTiming = buildFoldTree(sheet.panels.map(p => ({ ...p, tuckInsertionClearance: undefined })));
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(13);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            expect(matrices).toEqual(panelMatrices(originalTiming, fraction));
        }
        const order = ['glue', 'back', 'side-1', 'front', 'side-2', 'top-dust-1', 'bottom-dust-1',
            'top-dust-2', 'bottom-dust-2', 'top-lid', 'top-tuck', 'bottom-lid', 'bottom-tuck'];
        expect(row.faces).toHaveLength(order.length);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        for (const [index, path] of row.faces.entries()) {
            const expected = sampleSvg(path)[0].points;
            const actual = panel(order[index]).polygon;
            const a = bounds([expected]), b = bounds([actual]);
            for (const key of ['minX', 'minY', 'width', 'height'] as const)
                expect(b[key], order[index] + ' ' + key).toBeCloseTo(a[key], 2);
            expect(Math.abs(area(expected) - area(actual)), order[index]).toBeLessThan(.1);
        }
        const window = panel('front').holes![0];
        expect(bounds([window]).width).toBeCloseTo(40, 3);
        expect(bounds([window]).height).toBeCloseTo(140, 3);
        expect(area(window)).toBeCloseTo(area(traced[5].pts), 2);
        const folded = foldShape(sheet.panels, 1);
        const height = (id: string) => Math.max(...panel(id).polygon.map(q => folded.place(id, q).point.y));
        for (const end of ['top', 'bottom']) {
            expect(height(end + '-tuck')).toBeLessThanOrEqual(height('back') + .001);
            expect(height(end + '-tuck')).toBeGreaterThan(height('back') - 2);
        }
        expect(foldClashes(sheet.panels, .01)).toEqual([]);

        const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        for (const size of [result.candidateOverallMm, sheet.overallSize, result.referenceOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        report['10263003/' + slug + '/' + stock] = {
            input: [60, 60, 180, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'macaron10263003Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.MACARON_REPORT) writeFileSync(process.env.MACARON_REPORT, JSON.stringify(report, null, 2) + '\n');
});
