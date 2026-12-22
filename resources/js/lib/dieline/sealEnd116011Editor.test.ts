import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams, area, signedArea, union, resolveFlaps } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import profiles from './reference/seal-end-116011-editor.json';
import { svgPathToPolylines } from './svgPath';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'seal-end';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);

it('keeps saved 116011 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 100 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    expect(catalogueCaliper(seed, 'corrugated-f', .9)).toBe(.9);
    const selected = drawingForMaterial(fresh, 'white-custom');
    for (const other of [
        { ...selected, length: 101 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, glue: 15 } },
        { ...selected, sealEndStock: 'unknown' },
        { ...selected, options: { window: true } },
    ]) {
        const before = generateDieline({ ...other, sealEndStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

it('keeps the measured cut and hinges when only bleed is edited', () => {
    const base = generateDieline(fresh);
    expect(base.bleed).toBe(3);
    for (const bleed of [0, 6]) {
        const edited = generateDieline({ ...fresh, flapSizes: { bleed } });
        expect(edited.bleed).toBe(bleed);
        expect(edited.dxfBleed).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(base.bleedPath);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.cutPath).toBe(base.cutPath);
        expect(edited.creasePaths).toEqual(base.creasePaths);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable seal end stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).filter(key => !key.startsWith('corrugated-custom-')).sort());
});

for (const [key, row] of Object.entries(profiles)) {
    const extra = key.startsWith('corrugated-custom-');
    const stock = extra ? 'corrugated-custom' : key;
    it('116011 Manufacture ' + key + ' exports the measured cut, scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = extra ? row.t : catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Seal end must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params)).toMatchObject({ bleed: row.bleedMm, dust: 40, dustRadius: 8, dustGap: row.t });
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.sealEndStock]).toEqual(['mm', 120, 80, 150, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        expect(sheet.panels).toHaveLength(27);
        expect(sheet.panels.filter(p => p.hinge)).toHaveLength(26);
        expect(sheet.panels.flatMap(p => p.creases ?? [])).toHaveLength(9);
        const cuts = sampleSvg(row.cut);
        const traced = svgPathToPolylines(sheet.cutPath);
        expect(traced.map(p => p.closed)).toEqual(cuts.map(p => p.closed));
        expect(row.scores).toHaveLength(35);
        expect(sheet.creasePaths).toHaveLength(35);
        const faces = sheet.panels.map(p => p.polygon);
        const total = faces.reduce((sum, polygon) => sum + area(polygon), 0);
        const net = union(faces).reduce((sum, polygon) => sum + signedArea(polygon), 0);
        expect(Math.abs(total - Math.abs(net))).toBeLessThan(.01);
        expect(Math.abs(total - area(traced[0].pts))).toBeLessThan(.01);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(27);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        const at = (id: string) => {
            const panel = sheet.panels.find(p => p.id === id)!;
            return folded.place(id, panel.hinge!.a).point;
        };
        // The two seal flaps lie one board apart, as do the dust flaps and back seal.
        expect(at('bottom-front').z - at('bottom-back').z).toBeCloseTo(row.t, 3);
        for (const id of ['bottom-dust-side-1', 'bottom-dust-side-2']) {
            expect(at('bottom-back').z - at(id).z).toBeCloseTo(row.t, 3);
        }
        expect(at('top-front-lip').y).toBeCloseTo(40, 3);
        expect(at('top-back-lip').y).toBeCloseTo(40, 3);
        expect(at('top-front-tab').y).toBeCloseTo(stock.startsWith('corrugated-') ? 40 + 4 * row.t : 43, 3);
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
        if (extra) return;
        report['116011/' + slug + '/' + stock] = {
            input: [120, 80, 150, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'sealEnd116011Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.SEAL_REPORT) writeFileSync(process.env.SEAL_REPORT, JSON.stringify(report, null, 2) + '\n');
});
