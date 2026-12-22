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
import profiles from './reference/hook-tongue-editor-20261221.json';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { svgPathToPolylines } from './svgPath';

const report: Record<string, unknown> = {};
const products = { ...added, ...snapshot.products } as Record<string, BoxParams>;
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [slug, source] of Object.entries(profiles)) {
    const fresh = newBoxParams(catalogueMeasurement(products[slug], slug)!.params);
    const hook = source.id === 102622;
    const topology = hook ? [true, false, false, false, false, true, true, true]
        : [true, false, false, false, true, true, true, true, true, true, true];
    it(slug + ' respects disabled bleed and ignores the measured profile after resizing', () => {
        const stock = hook ? 'white-350g' : 'corrugated-e';
        const p = drawingForMaterial({ ...fresh, flapSizes: { ...fresh.flapSizes, bleed: 0 } }, stock);
        const sheet = generateDieline(p);
        expect(sheet.bleed).toBe(0);
        expect(sheet.bleedPath).toBe('');
        expect(sheet.dxfBleed).toBe(false);
        const resized = { ...p, length: p.length + 6 };
        expect(generateDieline(resized).cutPath).toBe(generateDieline({ ...resized, measuredEditorStock: undefined }).cutPath);
    });
    for (const [stock, grade] of Object.entries(source.stocks)) {
        it(slug + ' ' + stock + ' preserves cuts, open slits, separate scores and print margin', { timeout: 30000 }, () => {
            const row = source.paths[grade.index];
            const bleed = row.bleedMm;
            const material = snapshot.materials.find(m => m.slug === stock)!;
            const thickness = material.customizable ? grade.t : catalogueCaliper(fresh, stock, material.thicknessMm);
            expect(thickness).toBe(grade.t);
            const params = drawingForMaterial({ ...fresh, thickness: grade.t, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', ...source.input, stock]);
            const sheet = generateDieline(params);
            expect(sheet.bleed ?? 3).toBe(bleed);
            const roots = buildFoldTree(sheet.panels);
            expect(roots).toHaveLength(1);
            for (const fraction of [0, .5, 1]) {
                const matrices = panelMatrices(roots, fraction);
                expect(matrices.size).toBe(sheet.panels.length);
                for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
            }
            if (hook) {
                const wall = sheet.panels.find(p => p.id === 'side-right')!;
                expect(Math.max(...wall.polygon.map(v => v.x))).toBeCloseTo(423.5, 4);
                expect(sheet.panels.filter(p => p.holes?.length)).toHaveLength(3);
            }
            const cuts = sampleSvg(row.cut);
            expect(cuts.map(p => p.closed)).toEqual(topology);
            expect(svgPathToPolylines(sheet.cutPath).map(p => p.closed)).toEqual(topology);
            expect(row.scores).toHaveLength(hook ? 16 : 20);
            expect(sheet.creasePaths).toHaveLength(hook ? 15 : 20);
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
            report[source.id + '/' + slug + '/' + stock] = {
                input: [...source.input, grade.t], mode: 'Manufacture', bleed,
                source: 'editor-svg', test: 'hookTongueEditorOverlay.test.ts', maxErrorMm,
            };
        });
    }
}
afterAll(() => {
    if (process.env.HOOK_REPORT) writeFileSync(process.env.HOOK_REPORT, JSON.stringify(report, null, 2) + '\n');
});
