import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, area, signedArea, union, resolveFlaps } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import profiles from './reference/cube-101612-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'cube-folding-box';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const topology = [true, false, false, false, false, true];

it('keeps saved 101612 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-cube')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 100 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    expect(catalogueCaliper(seed, 'corrugated-f', .9)).toBe(.9);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, length: 101 },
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

it('covers each selectable cube stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).sort());
});

for (const [stock, row] of Object.entries(profiles)) {
    it('101612 Manufacture ' + stock + ' exports the measured two closed paths, four slits, fourteen scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Cube must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params).bleed).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 100.6, 100.6, 91.6, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.panels).toHaveLength(14);
        expect(sheet.panels.flatMap(p => p.hingeGaps ?? [])).toHaveLength(1);
        expect(sheet.panels.flatMap(p => p.slits ?? [])).toHaveLength(4);
        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(cuts.map(p => p.closed)).toEqual(topology);
        expect(traced.map(p => p.closed)).toEqual(topology);
        expect(row.scores).toHaveLength(14);
        expect(sheet.creasePaths).toHaveLength(14);

        // The assembled net must contain exactly one thumb hole, with no
        // duplicated panel area, even at the stepped bottom score ends.
        const faces = sheet.panels.map(p => p.polygon);
        const total = faces.reduce((sum, polygon) => sum + area(polygon), 0);
        const net = union(faces).reduce((sum, polygon) => sum + signedArea(polygon), 0);
        expect(Math.abs(total - Math.abs(net))).toBeLessThan(.01);
        expect(Math.abs(total - (area(traced[0].pts) - area(traced[5].pts)))).toBeLessThan(.01);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(14);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        const folded = foldShape(sheet.panels, 1);
        const point = (id: string) => folded.place(id, sheet.panels.find(p => p.id === id)!.polygon[0]).point;
        expect(point('front').y - point('tongue').y).toBeCloseTo(row.t, 3);
        for (const side of ['left', 'right']) {
            const inset = Math.abs(point('side-' + side).x - point('ear-' + side).x);
            expect(inset).toBeCloseTo(row.t, 3);
        }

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
        report['101612/' + slug + '/' + stock] = {
            input: [100.6, 100.6, 91.6, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'cube101612Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.CUBE_REPORT) writeFileSync(process.env.CUBE_REPORT, JSON.stringify(report, null, 2) + '\n');
});
