import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { area, bounds, generateDieline, newBoxParams } from './index';
import readings from './reference/straight-tuck-102600-editor.json';
import { svgPathToPolylines } from './svgPath';

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'straight-tuck';
const fresh = newBoxParams(catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params);
const report: Record<string, unknown> = {};
const order = ['glue', 'back', 'side-1', 'front', 'top-dust-1', 'bottom-dust-1', 'side-2', 'top-lid',
    'bottom-lid', 'top-dust-2', 'bottom-dust-2', 'top-tuck', 'bottom-tuck'];

it('102600 keeps each stock switch at the selected caliper and Manufacture dimensions', { timeout: 60000 }, () => {
    registerMaterials(snapshot.materials.map(m => ({
        ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
    })) as RegisteredMaterial[]);
    const options = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(m => !m.disabled);
    expect(options.map(m => m.value).sort()).toEqual(Object.keys(readings).sort());
    const store = useEditorStore.getState();
    try {
        store.setSource({ kind: 'parametric', params: fresh });
        for (const [stock, row] of Object.entries(readings)) {
            const option = options.find(m => m.value === stock)!;
            const t = catalogueCaliper(fresh, stock, option.thicknessMm)
                ?? clampThickness(row.t, thicknessRange(fresh, stock), stock);
            store.setMaterial(stock, t);
            const { source, material } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw new Error('Expected a parametric Straight Tuck box');
            expect(material).toBe(stock);
            const params = drawingForMaterial(source.params, material);
            expect([params.length, params.width, params.depth, params.thickness]).toEqual([120, 60, 160, row.t]);
            expect(generateDieline(params).overallSize).toEqual({ width: row.width, height: row.height });
        }
    } finally {
        store.loadDesign(store.design, store.designMeta);
    }
});

for (const [stock, row] of Object.entries(readings)) {
    it('102600 ' + stock + ' matches the measured 120 × 60 × 160 mm Manufacture drawing', { timeout: 150000 }, () => {
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const bleed = row.bleedMm;
        const params = drawingForMaterial({ ...fresh, thickness: row.t, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(['mm', 120, 60, 160]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        const cuts = sampleSvg(row.cut);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false]);
        expect(svgPathToPolylines(sheet.cutPath).map(p => p.closed)).toEqual([true, false, false, false]);
        expect(row.scores).toHaveLength(13);
        expect(sheet.creasePaths).toHaveLength(13);
        const comparison = compareDielineDxf(editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed), dielineToDxf(sheet), .02);
        const layers = comparison.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const error = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(error * 1e6) / 1e6];
        }));
        for (const size of [comparison.referenceOverallMm, comparison.candidateOverallMm, sheet.overallSize]) {
            expect(size.width).toBeCloseTo(row.width, 3);
            expect(size.height).toBeCloseTo(row.height, 3);
        }
        expect(sheet.panels).toHaveLength(13);
        // Only seven captures include independent face outlines in addition to the three layers.
        for (const [index, path] of row.panels.entries()) {
            const reference = sampleSvg(path)[0].points;
            const actual = sheet.panels.find(panel => panel.id === order[index])!.polygon;
            const a = bounds([actual]), b = bounds([reference]);
            for (const key of ['minX', 'minY', 'width', 'height'] as const)
                expect(a[key], order[index] + ' ' + key).toBeCloseTo(b[key], 2);
            expect(Math.abs(area(actual) - area(reference)), order[index] + ' area in square mm').toBeLessThan(.1);
        }
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(13);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        report['102600/' + slug + '/' + stock] = {
            input: [120, 60, 160, row.t], mode: 'Manufacture', bleed, source: 'editor-svg',
            test: 'straightTuck102600Editor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.STRAIGHT_REPORT && Object.keys(report).length === Object.keys(readings).length)
        writeFileSync(process.env.STRAIGHT_REPORT, JSON.stringify(report, null, 2) + '\n');
});
