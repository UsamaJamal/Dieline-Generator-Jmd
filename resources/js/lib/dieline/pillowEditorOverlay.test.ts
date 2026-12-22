import { writeFileSync } from 'node:fs';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import editor from './reference/pillow-187000-editor.json';

// 187000, Manufacture mm, default tooling. Use the raw Pacdora editor paths
// directly. The reference must never call the production path reader or writer.
const slug = 'pillow-box';
const fresh = newBoxParams(catalogueMeasurement(earlier[slug] as BoxParams, slug)!.params);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, t] of Object.entries(editor.stocks)) {
    const row = { ...editor, t };
    it('187000 ' + stock + ' exports the editor outline, both thumb cuts, scores and bleed', { timeout: 30000 }, () => {
        const bleed = row.bleedMm;
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: thickness!, pillowDetails: { bleed } }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(['mm', 160, 100, 40]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        // A 90° rotation is immaterial for circles. Assert equal radii before
        // normalizing this editor spelling for the axis-aligned test reader.
        const circles = (s: string) => sampleSvg(s.replace(/A\s*([\d.]+)[, ]+([\d.]+) 90 /g, (_, rx, ry) => {
            expect(+rx).toBe(+ry);
            return 'A ' + rx + ' ' + ry + ' 0 ';
        }));
        const cuts = circles(row.cut), margin = sampleSvg(row.bleed);
        expect(cuts.map(p => p.closed)).toEqual([true]);
        expect(margin.map(p => p.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(2);
        expect(row.curves).toHaveLength(4);
        const arcs = row.curves.flatMap(circles).flatMap(({ points }) =>
            points.slice(1).map((p, i) => [points[i].x, points[i].y, p.x, p.y]));
        expect(arcs.length).toBeGreaterThan(100);
        const candidate = dielineToDxf(sheet);
        const result = compareDielineDxf(editorDxf(cuts, [...row.scores, ...arcs], margin, bleed), candidate, .02);
        // The independent arc sampler can miss opposite tangent extrema
        // by one 0.0005 mm chord tolerance per side plus SVG rounding.
        expect(Math.abs(result.referenceOverallMm.width - row.w)).toBeLessThan(.0011);
        expect(result.referenceOverallMm.height).toBeCloseTo(row.h, 3);
        for (const size of [result.candidateOverallMm, sheet.overallSize]) {
            expect(size.width).toBeCloseTo(row.w, 3);
            expect(size.height).toBeCloseTo(row.h, 3);
        }
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        report['187000/' + slug + '/' + stock] = {
            input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'pillowEditorOverlay.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.PILLOW_REPORT) writeFileSync(process.env.PILLOW_REPORT, JSON.stringify(report, null, 2) + '\n');
});
