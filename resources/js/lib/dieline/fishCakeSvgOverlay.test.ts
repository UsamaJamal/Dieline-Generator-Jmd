import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { generateDieline, newBoxParams } from './index';
import cake from './reference/18022001-editor.json';
import fish from './reference/189020-editor.json';
import flutes from './reference/189020-corrugated.json';

const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [id, slug, editor, isFish] of [
    [18022001, 'cake-paper-bag', cake, false],
    [189020, 'hanging-fish-shaped-box', {
        ...fish,
        'corrugated-n': flutes[1],
        'corrugated-f': flutes[1.2],
        'corrugated-e': flutes[1.5],
        'corrugated-custom': flutes[1.5],
        'corrugated-custom-0.8': flutes[.8],
        'corrugated-custom-2': flutes[2],
    }, true],
] as const) {
    const fresh = newBoxParams(catalogueMeasurement(added[slug] as BoxParams, slug)!.params);
    for (const [key, row] of Object.entries(editor)) {
        const stock = key.startsWith('corrugated-custom-') ? 'corrugated-custom' : key;
        it(id + ' ' + key + ' compares the complete sheet, scores and bleed', { timeout: 30000 }, () => {
            const params = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            const sheet = generateDieline(params);
            expect(sheet.bleed).toBe(row.bleedMm);
            const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
            expect(cuts.filter(c => c.closed)).toHaveLength(3);
            expect(cuts.filter(c => !c.closed)).toHaveLength(isFish ? 19 : 0);
            expect(margin.map(p => p.closed)).toEqual(isFish ? [true, true] : [true]);
            expect(row.scores).toHaveLength(isFish ? 28 : 20);
            const result = compareDielineDxf(editorDxf(cuts, row.scores, margin, row.bleedMm), dielineToDxf(sheet), .02);
            for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
                expect(size.width).toBeCloseTo(row.w, 3);
                expect(size.height).toBeCloseTo(row.h, 3);
            }
            const layers = result.layers as Record<string, Layer>;
            const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
                const layer = layers[name];
                expect(layer.status, JSON.stringify(layer)).toBe('sampled match');
                const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
                return [name, Math.ceil(max * 1e6) / 1e6];
            }));
            report[id + '/' + slug + '/' + key] = {
                input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed: row.bleedMm,
                source: 'editor-svg', test: 'fishCakeSvgOverlay.test.ts', maxErrorMm,
            };
        });
    }
}
afterAll(() => {
    if (process.env.DIELINE_SVG_REPORT) writeFileSync(process.env.DIELINE_SVG_REPORT, JSON.stringify(report, null, 2) + '\n');
});
