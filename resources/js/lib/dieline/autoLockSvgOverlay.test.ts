import { buildOverallDimensionSpecs, hasLeftOverallDimension } from '@/components/editor/dielineAnnotations';
import { writeFileSync } from 'node:fs';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import editor from './reference/auto-lock-111080-editor.json';

// 111080, Manufacture mm, default tooling. Use the raw Pacdora editor paths
// directly. The reference must never call the production path reader or writer.
const slug = 'tuck-auto-lock-bottom';
const fresh = newBoxParams(catalogueMeasurement({style: slug, length:200.6,width:120.6,depth:250.3,unit:'mm',thickness:.5,construction:'folding'}, slug)!.params);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(editor)) {
    it('111080 ' + stock + ' exports the editor outline, handle, scores and bleed', { timeout: 30000 }, () => {
        const bleed = row.bleedMm;
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: thickness!, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(["mm", 200.6, 120.6, 250.3]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        expect(hasLeftOverallDimension(sheet)).toBe(true);
        for (const side of ['inside', 'outside'] as const) {
            const [width, height] = buildOverallDimensionSpecs(sheet, side);
            expect(width.valueMm).toBeCloseTo(666.9, 3);
            expect(width.y1).toBeGreaterThan(row.h);
            expect(height).toMatchObject({ y1: 0, y2: 426.6, valueMm: 426.6 });
            expect(side === 'outside' ? height.x1 < 0 : height.x1 > row.w).toBe(true);
        }
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(cuts.map(p => p.closed)).toEqual([true,true]);
        expect(margin.map(p => p.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(11);
        const candidate = dielineToDxf(sheet);
        const result = compareDielineDxf(editorDxf(cuts, row.scores, margin, bleed), candidate, .02);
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
        report['111080/' + slug + '/' + stock] = {
            input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'autoLockSvgOverlay.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.DIELINE_SVG_REPORT) writeFileSync(process.env.DIELINE_SVG_REPORT, JSON.stringify(report, null, 2) + '\n');
});
