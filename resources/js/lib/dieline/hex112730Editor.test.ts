import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, formatDimension } from '@/components/editor/dielineAnnotations';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import profiles from './reference/hex-112730-editor.json';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { svgPathToPolylines } from './svgPath';

const report: Record<string, unknown> = {};
const products = { ...added, ...snapshot.products } as Record<string, BoxParams>;
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const slug = 'custom-dimensions-tuck-end-hexagon';
const fresh = newBoxParams(catalogueMeasurement(products[slug],slug)!.params);
const topology = [true, ...Array(42).fill(false)];

// Pacdora 112730 Manufacture, 2026-12-22 user screenshot. The side
// and two regular hexagon caps give a 371.524558 mm overall height.
it('rounds the 210g White editor height once while preserving the exported sheet', () => {
    const params = drawingForMaterial({ ...fresh, length: 60.6, width: 161.6, depth: 60.6, thickness: .27 }, 'white-210g');
    expect(isManufactureTemplate(params, 'white-210g')).toBe(true);
    const sheet = generateDieline(params);
    expect(sheet.overallSize).toEqual({ width: 376.1, height: 371.525 });
    for (const side of ['outside', 'inside'] as const) {
        const [width, height] = buildOverallDimensionSpecs(sheet, side);
        expect(formatDimension(width.valueMm, 'mm')).toBe('376.1 mm');
        expect(formatDimension(height.labelMm ?? height.valueMm, 'mm')).toBe('371.52 mm');
        expect(height.y2 - height.y1).toBeCloseTo(371.525, 6);
    }
});

for (const [stock, row] of Object.entries(profiles)) {
        it(slug + ' ' + stock + ' preserves cuts, open slits, separate scores and print margin', { timeout: 30000 }, () => {
            const bleed = row.bleedMm;
            const material = snapshot.materials.find(m => m.slug === stock)!;
            const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
            expect(thickness).toBe(row.t);
            const params = drawingForMaterial({ ...fresh, thickness: row.t, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 61, 160, 61, stock]);
            const sheet = generateDieline(params);
            expect(sheet.bleed ?? 3).toBe(bleed);
            const roots = buildFoldTree(sheet.panels);
            expect(roots).toHaveLength(1);
            for (const fraction of [0, .5, 1]) {
                const matrices = panelMatrices(roots, fraction);
                expect(matrices.size).toBe(sheet.panels.length);
                for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            }
            expect(sheet.panels).toHaveLength(19);
            expect(sheet.panels.find(p => p.id === 'top-lid')!.slits).toHaveLength(74);
            const cuts = sampleSvg(row.cut);
            expect(cuts.map(p => p.closed)).toEqual(topology);
            expect(svgPathToPolylines(sheet.cutPath).map(p => p.closed)).toEqual(topology);
            expect(row.scores).toHaveLength(22);
            expect(sheet.creasePaths).toHaveLength(22);
            const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed);
            const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
            const layers = result.layers as Record<string, Layer>;
            const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
                const layer = layers[name];
                expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
                const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
                return [name, Math.ceil(max * 1e6) / 1e6];
            }));
            for (const size of [result.candidateOverallMm, sheet.overallSize]) {
                expect(size.width).toBeCloseTo(result.referenceOverallMm.width, 2);
                expect(size.height).toBeCloseTo(result.referenceOverallMm.height, 2);
            }
            report[112730 + '/' + slug + '/' + stock] = {
                input: [61, 160, 61, row.t], mode: 'Manufacture', bleed,
                source: 'editor-svg', test: 'hex112730Editor.test.ts', maxErrorMm,
            };
        });
}
afterAll(() => {
    if (process.env.HEX_REPORT) writeFileSync(process.env.HEX_REPORT, JSON.stringify(report, null, 2) + '\n');
});
