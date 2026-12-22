import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import profiles from './reference/display-15130001-editor.json';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { svgPathToPolylines } from './svgPath';

const report: Record<string, unknown> = {};
const products = { ...added, ...snapshot.products } as Record<string, BoxParams>;
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const slug = 'tuck-top-display-box';
const fresh = newBoxParams(catalogueMeasurement(products[slug],slug)!.params);
const topology = [true, ...Array(14).fill(false)];
for (const [stock, row] of Object.entries(profiles)) {
        it(slug + ' ' + stock + ' preserves cuts, open slits, separate scores and print margin', { timeout: 150000 }, () => {
            const bleed = row.bleedMm;
            const material = snapshot.materials.find(m => m.slug === stock)!;
            const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
            expect(thickness).toBe(row.t);
            const params = drawingForMaterial({ ...fresh, thickness: row.t, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 103, 107, 73, stock]);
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
            expect(sheet.panels.filter(p => p.hingeGaps?.length)).toHaveLength(2);
            const cuts = sampleSvg(row.cut);
            expect(cuts.map(p => p.closed)).toEqual(topology);
            expect(svgPathToPolylines(sheet.cutPath).map(p => p.closed)).toEqual(topology.slice(0, 11));
            expect(row.scores).toHaveLength(18);
            expect(sheet.creasePaths).toHaveLength(18);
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
            report[15130001 + '/' + slug + '/' + stock] = {
                input: [103, 107, 73, row.t], mode: 'Manufacture', bleed,
                source: 'editor-svg', test: 'display15130001Editor.test.ts', maxErrorMm,
            };
        });
}
afterAll(() => {
    if (process.env.DISPLAY_REPORT) writeFileSync(process.env.DISPLAY_REPORT, JSON.stringify(report, null, 2) + '\n');
});
