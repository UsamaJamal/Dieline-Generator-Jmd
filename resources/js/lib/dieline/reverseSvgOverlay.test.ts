import { writeFileSync } from 'node:fs';
import DxfParser, { type ILineEntity } from 'dxf-parser';
import { sampleSvg, editorDxf, type Path } from './editorSvgReference';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, Pt } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import editor from './reference/reverse-tuck-100010-editor.json';

// 100010, Manufacture mm, default tooling. Use the raw Pacdora editor paths
// directly. The reference must never call the production path reader or writer.
const slug = 'reverse-tuck';
const fresh = newBoxParams(catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params);
const report: Record<string, unknown> = {};
// A closed outline contributes even vertex degrees. Every open slit leaves
// two odd vertices, including its junction on the outer contour.
function checkSlits(candidate: string, slits: Path[]) {
    const entities = new DxfParser().parseSync(candidate)!.entities;
    const cuts = entities.filter((e): e is ILineEntity => e.layer === 'CUT' && e.type === 'LINE');
    expect(entities.filter(e => e.layer === 'FOLD')).toHaveLength(12);
    const points = cuts.flatMap(e => e.vertices);
    const left = Math.min(...points.map(p => p.x)), top = Math.max(...points.map(p => p.y));
    const odd = new Map<string, Pt>();
    for (const p of points) {
        const key = p.x + ',' + p.y;
        if (!odd.delete(key)) odd.set(key, { x: p.x - left, y: top - p.y });
    }
    expect(odd.size).toBe(8);
    for (const { points } of slits) {
        for (const end of [points[0], points.at(-1)!]) {
            const match = [...odd].find(([, p]) => Math.hypot(p.x - end.x, p.y - end.y) < .001);
            expect(match, 'open slit endpoint ' + JSON.stringify(end)).toBeDefined();
            odd.delete(match![0]);
        }
    }
}

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(editor)) {
    it('100010 ' + stock + ' exports the editor outline, four open slits, scores and bleed', { timeout: 30000 }, () => {
        const bleed = row.bleedMm;
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: thickness!, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.reverseTuckStock]).toEqual(['mm', 120, 60, 160, stock]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(cuts.map(p => p.closed)).toEqual([true, false, false, false, false]);
        expect(margin.map(p => p.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(12);
        const candidate = dielineToDxf(sheet);
        checkSlits(candidate, cuts.slice(1));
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
        report['100010/' + slug + '/' + stock] = {
            input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'reverseSvgOverlay.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.DIELINE_SVG_REPORT) writeFileSync(process.env.DIELINE_SVG_REPORT, JSON.stringify(report, null, 2) + '\n');
});
