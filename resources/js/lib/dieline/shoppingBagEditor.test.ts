import { Box3, Vector3 } from 'three';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { writeFileSync } from 'node:fs';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import editor from './reference/bag-220012-editor.json';

// 220012, Manufacture mm, default tooling. Use the raw Pacdora editor paths
// directly. The reference must never call the production path reader or writer.
const slug = 'shopping-bag';
const fresh = newBoxParams(catalogueMeasurement(snapshot.products[slug] as import('@/types/design').BoxParams, slug)!.params);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(editor)) {
    it('220012 ' + stock + ' exports the editor outline, handle, scores and bleed', { timeout: 30000 }, () => {
        const bleed = row.bleedMm;
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: thickness! }, stock);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth]).toEqual(['mm', 220, 80, 280]);
        const sheet = generateDieline(params);
        expect(sheet.bleed).toBe(bleed);
        const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
        expect(cuts.map(p => p.closed)).toEqual([false, ...Array(8).fill(true)]);
        expect(margin.map(p => p.closed)).toEqual([true]);
        expect(row.scores).toHaveLength(35);
        const candidate = dielineToDxf(sheet);
        // One editor score is a zero-length point at the gusset apex.
        const scores = row.scores.filter(([x,y,u,v]) => x !== u || y !== v);
        expect(scores).toHaveLength(34);
        const result = compareDielineDxf(editorDxf(cuts, scores, margin, bleed), candidate, .02);
        const roots = buildFoldTree(sheet.panels);
        expect(roots).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(roots, fraction);
            const world = sheet.panels.flatMap(panel => panel.polygon.map(q => toWorld(q).applyMatrix4(matrices.get(panel.id)!)));
            const sizes = new Box3().setFromPoints(world).getSize(new Vector3()).toArray().sort((a,b) => a-b);
            expect(sizes.every(Number.isFinite)).toBe(true);
            if (fraction === 0) expect(sizes[2]).toBeCloseTo(row.w, 3);
            if (fraction === 1) {
                for (const [i, target] of [80, 220, 280].entries()) expect(Math.abs(sizes[i]-target)).toBeLessThan(3);
            }
        }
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
        report['220012/' + slug + '/' + stock] = {
            input: [params.length, params.width, params.depth, params.thickness], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'shoppingBagEditor.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.BAG_REPORT) writeFileSync(process.env.BAG_REPORT, JSON.stringify(report, null, 2) + '\n');
});
