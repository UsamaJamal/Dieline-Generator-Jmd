import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { support310140Profiles, support310140Row } from './styles/support310140Profile';

const slug = 'custom-dimensions-inserts-dividers-supports';
const seed = earlier[slug as keyof typeof earlier] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const items = pickerMaterialGroups(fresh).flatMap(g => g.items);
const grades = items.filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

const ids = [
    'top', 'shelf', 'back', 'front', 'side-left', 'side-right', 'pocket-back', 'pocket-front',
    'pocket-left', 'pocket-right', 'leg', 'riser',
];

it('310140 keeps manufacture records scoped to measured stocks and unmodified tooling', () => {
    expect(grades).toHaveLength(20);
    expect(Object.keys(support310140Profiles).sort()).toEqual(grades.map(g => g.value).sort());
    for (const [stock, row] of Object.entries(support310140Profiles)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.input[3] }, stock);
        if (stock === 'white-350g') continue; // Public default uses measuredInsert.
        expect(support310140Row(p)).toBe(row);
        for (const change of [{ width: 202 }, { thickness: .473 }, { options: { window: true } },
            { measuredPaperPreset: undefined }, { flapSizes: { dust: 26 } }]) {
            expect(support310140Row({ ...p, ...change })).toBeUndefined();
        }
    }
});

for (const [stock, row] of Object.entries(support310140Profiles)) {
    it('310140 Manufacture ' + stock + ' checks the opening, diagonal cuts, thumb notches, split scores and bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.input[3]);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric support insert');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params.construction).toBe('folding');
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([200.6, 100.6, 50.3, row.input[3]]);
        const sheet = generateDieline(params);
        const cuts = sampleSvg(row.cut);
        const { h: height, w: width } = row;
        expect(cuts).toHaveLength(8);
        expect(sheet.panels).toHaveLength(ids.length);
        const scores = new Set(row.scores.map(s => s.join(',')));
        expect(sheet.creasePaths).toHaveLength(scores.size);
        expect(sheet.safePath).toBeTruthy();
        expect(sheet.bleed).toBe(row.bleedMm);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(row.bleedMm);
        expect(flaps.relief).toBeCloseTo(row.scores[0][0] - row.scores[3][0], 5);
        expect(sheet.overallSize.width).toBeCloseTo(width, 5);
        expect(sheet.overallSize.height).toBeCloseTo(height, 5);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        expect(panel('top').holes).toHaveLength(1);
        // The return and its optional strip remain a single local panel
        // with an extra crease. Check both boundaries from the live masks.
        if (row.faces.length === 13) {
            const riser = panel('riser');
            const [a, b] = row.faces.slice(11).map(d => bounds([sampleSvg(d)[0].points]));
            const combined = bounds([riser.polygon]);
            for (const strip of [a, b]) {
                expect(combined.minX).toBeCloseTo(strip.minX, 3);
                expect(combined.maxX).toBeCloseTo(strip.maxX, 3);
            }
            expect(combined.minY).toBeCloseTo(a.minY, 3);
            expect(combined.maxY).toBeCloseTo(b.maxY, 3);
            expect(a.maxY).toBeCloseTo(b.minY, 3);
            if (b.height > 0) expect(riser.creases?.[0].a.y).toBeCloseTo(b.minY, 3);
            else expect(riser.creases).toBeUndefined();
        }
        for (const [i, path] of row.faces.entries()) {
            if (i >= 11 && row.faces.length === 13) continue;
            const p = panel(ids[i]);
            const ref = sampleSvg(path)[0].points;
            expect(Math.max(maxGap(p.polygon, ref), maxGap(ref, p.polygon)), p.id).toBeLessThan(.02);
            if (p.parentId) expect(panel(p.parentId)).toBeDefined();
        }
        for (const [i, path] of cuts.entries()) {
            const box = bounds([path.points]);
            if (i > 0 && i < 5) {
                expect(path.closed).toBe(false);
                expect(box.width).toBeCloseTo(flaps.pocketDepth, 3);
                expect(box.height).toBeCloseTo(flaps.pocketDepthRight, 3);
            }
            if (i === 5 || i === 6) {
                expect(box.width).toBeCloseTo(2 * flaps.thumbRadius, 2);
                expect(box.height).toBeCloseTo(2 * flaps.thumbRadius, 2);
            }
        }
        if (stock !== 'white-350g') {
            const off = generateDieline({ ...params, flapSizes: { bleed: 0 } });
            expect(off.cutPath).toBe(sheet.cutPath);
            expect(off.bleedPath).toBe('');
            expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        }
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
        for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(width, 2);
            expect(size.height).toBeCloseTo(height, 2);
        }
        if (stock === 'corrugated-b') {
            // The old filename says E, but its 3 mm corner relief and support
            // scores agree with the measured B geometry. Stock identity comes
            // from the live picker and is never inferred from this filename.
            const archive = readFileSync('resources/js/fixtures/dielines/insert-support-310140-200.6x100.6x50.3-e-flute-1.5mm-reference.dxf', 'utf8');
            const native = compareDielineDxf(archive, dielineToDxf(sheet), .02);
            expect(native.referenceOverallMm.width).toBeCloseTo(301.2, 4);
            expect(native.referenceOverallMm.height).toBeCloseTo(345.8, 4);
            for (const layer of Object.values(native.layers as Record<string, Layer>)) {
                expect(layer.status).toBe('sampled match');
            }
        }
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        expect(isManufactureTemplate(params, stock)).toBe(true);
        proofs['310140/' + slug + '/' + stock] = {
            input, mode: 'Manufacture', bleed: sheet.bleed, source: 'editor-svg', test: 'support310140Stocks.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.SUPPORT_STOCKS_310140_REPORT) writeFileSync(process.env.SUPPORT_STOCKS_310140_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
