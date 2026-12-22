import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { area } from './geometry';
import { generateDieline, newBoxParams } from './index';
import roof from './reference/tuck-110890-editor.json';
import lid from './reference/tuck-110900-editor.json';
import { svgPathToPolylines } from './svgPath';

const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [id, slug, data, slots, count, dims] of [
    [110890, 'tuck-roof-type', roof, 6, 26, [120.6, 60.6, 160.6]],
    [110900, 'tuck-lid', lid, 2, 15, [120.6, 80.6, 161.1]],
] as const) {
    const fresh = newBoxParams(catalogueMeasurement(added[slug] as BoxParams, slug)!.params);
    // Separate live selections confirmed exact equality of the visible
    // cut, score and bleed layers for each custom option at these calipers.
    const captures = {
        ...data,
        'white-custom': data['white-350g'],
        'kraft-custom': data['white-350g'],
        'art-custom': data['white-350g'],
        'corrugated-custom': data['corrugated-e'],
    };
    for (const [stock, row] of Object.entries(captures)) {
        it(id + ' ' + stock + ' Manufacture editor vs emitted DXF', { timeout: 60000 }, () => {
            const material = snapshot.materials.find((m) => m.slug === stock)!;
            const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
            expect(thickness).toBe(row.t);
            const bleed = row.bleedMm;
            const params = drawingForMaterial({ ...fresh, thickness: thickness!, flapSizes: { ...fresh.flapSizes, bleed } }, stock);
            expect([params.length, params.width, params.depth]).toEqual(dims);
            expect(params.measuredEditorStock).toBe(stock);
            expect(isManufactureTemplate(params, stock)).toBe(true);
            const sheet = generateDieline(params);
            // Parse the editor SVG separately from the production path reader.
            const cuts = sampleSvg(row.cut),
                margin = sampleSvg(row.bleed);
            expect(cuts.map((p) => p.closed)).toEqual([true, ...Array(slots).fill(false)]);
            expect(margin.map((p) => p.closed)).toEqual([true]);
            expect(sheet.bleed).toBe(bleed);
            expect(sheet.dxfBleed).toBe(true);
            expect(sheet.creasePaths).toHaveLength(count);
            expect(row.scores).toHaveLength(count);
            const drawn = svgPathToPolylines(sheet.cutPath);
            expect(drawn.map((p) => p.closed)).toEqual(cuts.map((p) => p.closed));
            const result = compareDielineDxf(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), 0.02);
            for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
                expect(size.width).toBeCloseTo(row.width, 2);
                expect(size.height).toBeCloseTo(row.height, 2);
            }
            const layers = result.layers as Record<string, Layer>;
            const maxErrorMm = Object.fromEntries(
                ['cut', 'crease', 'bleed'].map((name) => {
                    const layer = layers[name];
                    expect(layer.status, JSON.stringify(layer)).toBe('sampled match');
                    return [name, Math.ceil(1e6 * Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm)) / 1e6];
                }),
            );
            const tree = buildFoldTree(sheet.panels);
            expect(tree).toHaveLength(1);
            expect(sheet.panels).toHaveLength(id === 110890 ? 24 : 16);
            for (const fold of [0, 0.5, 1]) {
                const matrices = panelMatrices(tree, fold);
                expect(sheet.panels.every((p) => matrices.get(p.id)?.elements.every(Number.isFinite))).toBe(true);
            }
            // The 3D faces should tile the measured flat cut, allowing the
            // 0.001 mm path writer rounding at the shared edge endpoints.
            const panelArea = sheet.panels.reduce((sum, p) => sum + area(p.polygon), 0);
            expect(Math.abs(panelArea - area(drawn[0].pts))).toBeLessThan(1);
            report[id + '/' + slug + '/' + stock] = {
                input: [...dims, row.t],
                mode: 'Manufacture',
                bleed,
                source: 'editor-svg',
                test: 'roofLidSvgOverlay.test.ts',
                maxErrorMm,
            };
        });
    }
    it(slug + ' keeps manual flaps, resized drawings and other thicknesses independent of the captures', { timeout: 60000 }, () => {
        const chosen = drawingForMaterial(fresh, 'white-350g');
        for (const change of [{ length: 130 }, { thickness: 0.42 }, { flapSizes: { standard: true, glue: 17 } }]) {
            expect(generateDieline({ ...chosen, ...change }).cutPath).toEqual(generateDieline({ ...fresh, ...change }).cutPath);
        }
        const custom = generateDieline({ ...chosen, flapSizes: { standard: true, bleed: 7 } });
        expect(custom.bleed).toBe(7);
        expect(custom.bleedPath).not.toEqual(generateDieline(chosen).bleedPath);
    });
}
afterAll(() => {
    if (process.env.DIELINE_LID_REPORT) writeFileSync(process.env.DIELINE_LID_REPORT, JSON.stringify(report, null, 2) + '\n');
});
