import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams, resolveFlaps } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { cake11229001Profiles, cake11229001Row } from './styles/cake11229001Profile';

const slug = 'cake-box-with-window';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('11229001 keeps manufacture records scoped to measured stocks and unmodified tooling', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(cake11229001Profiles).sort()).toEqual(grades.map(g => g.value).sort());
    for (const [stock, row] of Object.entries(cake11229001Profiles)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(cake11229001Row(p)).toBe(row);
        // Only a custom board is drawn between the grades; another size or thickness follows Pacdora, see customSize.test.ts.
        const between = stock.endsWith('-custom') ? [] : [{ thickness: .473 }];
        for (const change of [{ width: 111 }, ...between, { options: { window: true } },
            { measuredPaperPreset: undefined }, { flapSizes: { glue: 26 } }]) {
            expect(cake11229001Row({ ...p, ...change })).toBeUndefined();
        }
    }
});

for (const [stock, row] of Object.entries(cake11229001Profiles)) {
    it('11229001 Manufacture ' + stock + ' checks crown, grips, slots, window, glue and print bleed', { timeout: 30_000 }, () => {
        const choice = grades.find(g => g.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected parametric cake box');
        const params = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(params.construction).toBe('folding');
        expect(isManufactureTemplate(params, stock)).toBe(true);
        const input = [params.length, params.width, params.depth, params.thickness];
        expect(input).toEqual([220, 110, 120, row.t]);
        const sheet = generateDieline(params);
        const cuts = sampleSvg(row.cut);
        const paths = sampleSvg(sheet.cutPath);
        expect(cuts).toHaveLength(6);
        expect(paths).toHaveLength(cuts.length);
        expect(sheet.panels).toHaveLength(15);
        expect(sheet.creasePaths).toHaveLength(16);
        expect(sheet.safePath).toBeTruthy();
        expect(sheet.bleed).toBe(row.bleedMm);
        const flaps = resolveFlaps(params);
        expect(flaps.bleed).toBe(row.bleedMm);
        expect(flaps.slot).toBeCloseTo(bounds([cuts[3].points]).width, 4);
        if ('details' in row) expect(flaps).toMatchObject(row.details);
        const span = bounds(cuts.map(c => c.points));
        expect(span.minY).toBeCloseTo(row.originY, 5);
        expect(span.width).toBeCloseTo(row.w, 2);
        expect(span.height + span.minY).toBeCloseTo(row.h, 2);
        expect(sheet.overallSize.width).toBeCloseTo(span.width, 5);
        expect(sheet.overallSize.height).toBeCloseTo(span.height, 5);
        expect(bounds(sheet.panels.map(p => p.polygon)).minY).toBeCloseTo(0, 6);
        for (const [i, path] of paths.entries()) {
            expect(path.closed && cuts[i].closed).toBe(true);
            const ref = cuts[i].points.map(({ x, y }) => ({ x, y: y - row.originY }));
            expect(Math.max(maxGap(path.points, ref), maxGap(ref, path.points)), i + ' cut').toBeLessThan(.02);
        }
        const off = generateDieline({ ...params, flapSizes: { bleed: 0 } });
        expect(off.cutPath).toBe(sheet.cutPath);
        expect(off.bleedPath).toBe('');
        expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        proofs['11229001/' + slug + '/' + stock] = {
            span: sheet.overallSize, input, mode: 'Manufacture', bleed: sheet.bleed, source: 'editor-svg', test: 'cake11229001Stocks.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.CAKE_STOCKS_11229001_REPORT) writeFileSync(process.env.CAKE_STOCKS_11229001_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
