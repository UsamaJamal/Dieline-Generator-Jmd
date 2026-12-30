import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg, type Path } from './editorSvgReference';
import reference from './reference/cake-handle-11208301-editor.json';
import { cakeHandle11208301Row, cakeHandle11208301Stocks } from './styles/cakeHandle11208301Profile';

// Pacdora 11208301, public editor on 23 December 2026: every stock its menu enables at the
// 150 × 150 × 151 mm Manufacture default. The reference layers are sampled by editorSvgReference,
// which shares no code with the generator's own path reader.
const slug = 'cake-box-with-handle';
const seed = { style: 'cake-handle', length: 150, width: 150, depth: 151, thickness: .5, unit: 'mm', construction: 'folding' } as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const length = (path: Path) => path.points.reduce((sum, p, i, all) => i ? sum + Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) : sum, 0)
    + (path.closed ? Math.hypot(path.points[0].x - path.points.at(-1)!.x, path.points[0].y - path.points.at(-1)!.y) : 0);
const gap = (a: Path, b: Path) => Math.max(maxGap(a.points, b.points), maxGap(b.points, a.points));

it('11208301 offers exactly the stocks of the public menu and records each one', () => {
    expect(grades.map(g => g.value).sort()).toEqual([...cakeHandle11208301Stocks].sort());
    expect(grades).toHaveLength(17);
    expect(reference.drawings).toHaveLength(14);
    expect(reference.input).toEqual([150, 150, 151]);
    // The capture's own totals agree with the editor's Info panel for every stock.
    for (const [stock, row] of Object.entries(reference.stocks)) {
        const d = reference.drawings[row.drawing];
        expect(d.cut).toHaveLength(5);
        expect(d.faces).toHaveLength(17);
        expect(d.scores).toHaveLength(18);
        const cut = sampleSvg(d.cut.join(' ')).reduce((sum, path) => sum + length(path), 0);
        const crease = d.scores.reduce((sum, [x, y, u, v]) => sum + Math.hypot(u - x, v - y), 0);
        // The Info panel's crease total is exact. Its cut total reads 2.61 to 2.75 mm under the true
        // curve length on every stock, a steady offset with no room for a missing or doubled cut.
        expect(cut - row.cutLength, stock + ' cut length ' + cut).toBeGreaterThan(2.6);
        expect(cut - row.cutLength, stock + ' cut length ' + cut).toBeLessThan(2.76);
        expect(Math.abs(crease - row.creaseLength), stock + ' crease length ' + crease).toBeLessThan(.006);
        const span = bounds(sampleSvg(d.cut.join(' ')).map(c => c.points));
        expect([span.minX, span.minY]).toEqual([0, 0]);
        expect(span.width).toBeCloseTo(row.w, 2);
        expect(span.height).toBeCloseTo(row.h, 2);
    }
});

it('11208301 keeps the recorded drawing to its Manufacture preset and draws other sizes by rule', { timeout: 240_000 }, () => {
    // A design opened without a stock is on the public default board.
    expect(cakeHandle11208301Row(seed)?.stock).toBe('white-350g');
    expect(generateDieline(seed).cutPath).toBe(generateDieline(drawingForMaterial(fresh, 'white-350g')).cutPath);
    for (const stock of cakeHandle11208301Stocks) {
        const p = drawingForMaterial({ ...fresh, thickness: reference.stocks[stock as keyof typeof reference.stocks].t }, stock);
        expect(cakeHandle11208301Row(p)?.stock).toBe(stock);
        for (const change of [{ length: 151 }, { width: 149 }, { depth: 150 }, { thickness: .473 }, { options: { window: true } },
            { flapSizes: { glue: 26 } }, { construction: 'corrugated' as const }, { measuredEditorStock: 'corrugated-e' }]) {
            expect(cakeHandle11208301Row({ ...p, ...change }), stock + ' ' + JSON.stringify(change)).toBeUndefined();
        }
    }
    // A customer's own size is a complete drawing of the same parts, not the preset stretched.
    const preset = generateDieline(drawingForMaterial(fresh, 'white-350g'));
    for (const change of [{ length: 180 }, { width: 120 }, { depth: 200 }, { length: 6, width: 5, depth: 7, thickness: .02, unit: 'in' as const }]) {
        const sheet = generateDieline(drawingForMaterial({ ...fresh, ...change }, 'white-350g'));
        expect(sheet.panels.map(p => p.id)).toEqual(preset.panels.map(p => p.id));
        expect(sheet.creasePaths).toHaveLength(18);
        expect(sampleSvg(sheet.cutPath)).toHaveLength(5);
        expect(sheet.cutPath).not.toBe(preset.cutPath);
        expect(sheet.bleed).toBe(3);
        const span = bounds(sampleSvg(sheet.cutPath).map(c => c.points));
        expect(span.minX).toBeCloseTo(0, 6);
        expect(span.minY).toBeCloseTo(0, 6);
        expect(sheet.overallSize.width).toBeCloseTo(span.width, 3);
        expect(sheet.overallSize.height).toBeCloseTo(span.height, 3);
    }
    // One more millimetre of height moves the bottom and nothing above it.
    const taller = generateDieline(drawingForMaterial({ ...fresh, depth: 152 }, 'white-350g'));
    expect(taller.overallSize.height - preset.overallSize.height).toBeCloseTo(1, 3);
    expect(taller.overallSize.width).toBeCloseTo(preset.overallSize.width, 3);
});

for (const stock of cakeHandle11208301Stocks) {
    const row = reference.stocks[stock as keyof typeof reference.stocks];
    const drawing = reference.drawings[row.drawing];
    it('11208301 Manufacture ' + stock + ' matches cut, slots, hand holes, creases, faces and print bleed', { timeout: 120_000 }, () => {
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
        expect(input).toEqual([150, 150, 151, row.t]);

        const sheet = generateDieline(params);
        const cuts = sampleSvg(drawing.cut.join(' '));
        const paths = sampleSvg(sheet.cutPath);
        expect(cuts).toHaveLength(5);
        expect(paths).toHaveLength(cuts.length);
        const cutGaps = paths.map((path, i) => gap(path, cuts[i]));
        for (const [i, value] of cutGaps.entries()) expect(value, i + ' cut').toBeLessThan(.02);

        expect(sheet.creasePaths).toHaveLength(18);
        for (const [i, path] of sheet.creasePaths.entries()) {
            const [a, b] = sampleSvg(path)[0].points;
            const [x, y, u, v] = drawing.scores[i];
            expect(Math.max(Math.abs(a.x - x), Math.abs(a.y - y), Math.abs(b.x - u), Math.abs(b.y - v)), i + ' crease').toBeLessThan(.001);
        }

        expect(sheet.panels).toHaveLength(17);
        expect(new Set(sheet.panels.map(p => p.id)).size).toBe(17);
        const faces = drawing.faces.map(face => sampleSvg(face)[0]);
        const used = new Set<number>();
        for (const panel of sheet.panels) {
            const i = faces.findIndex((face, n) => !used.has(n) && gap({ points: panel.polygon, closed: true }, face) < .02);
            expect(i, panel.id + ' has a recorded face').toBeGreaterThanOrEqual(0);
            used.add(i);
        }
        expect(sheet.panels.filter(p => p.holes?.length).map(p => p.id).sort()).toEqual(['top-1', 'top-3']);

        expect(sheet.safePath).toBeTruthy();
        expect(sheet.bleed).toBe(drawing.bleedMm);
        expect(drawing.bleedMm).toBe(stock.startsWith('corrugated-') ? 5 : 3);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 2);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 2);
        expect(bounds(sheet.panels.map(p => p.polygon)).minY).toBeCloseTo(0, 6);
        expect(bounds(sheet.panels.map(p => p.polygon)).minX).toBeCloseTo(0, 6);

        const off = generateDieline({ ...params, flapSizes: { bleed: 0 } });
        expect(off.cutPath).toBe(sheet.cutPath);
        expect(off.creasePaths).toEqual(sheet.creasePaths);
        expect(off.bleedPath).toBe('');
        expect(dielineToDxf(off)).not.toContain('\n8\nBLEED\n');
        const wide = generateDieline({ ...params, flapSizes: { bleed: drawing.bleedMm + 1 } });
        expect(wide.cutPath).toBe(sheet.cutPath);
        expect(wide.bleed).toBe(drawing.bleedMm + 1);
        expect(wide.bleedPath).toBeTruthy();

        const dxf = editorDxf(cuts, drawing.scores, sampleSvg(drawing.bleed), drawing.bleedMm);
        const report = compareDielineDxf(dxf, dielineToDxf(sheet), .02);
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            maxErrorMm[name] = Math.ceil(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm) * 1e6) / 1e6;
        }
        proofs['11208301/' + slug + '/' + stock] = {
            span: sheet.overallSize, pacdoraSheet: [row.w, row.h], input, mode: 'Manufacture', bleed: sheet.bleed,
            source: 'editor-svg', test: 'cakeHandle11208301Stocks.test.ts', maxErrorMm, maxCutRingGapMm: Math.ceil(Math.max(...cutGaps) * 1e6) / 1e6,
        };
    });
}
afterAll(() => {
    if (process.env.CAKE_HANDLE_11208301_REPORT) writeFileSync(process.env.CAKE_HANDLE_11208301_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});

// Pacdora's own DXF export of the default (downloaded 23 December 2026, premium account) against
// the DXF this editor writes: the same comparison the parity checklist asks for.
it('11208301 DXF export equals the Pacdora DXF on 350 g white', { timeout: 120_000 }, () => {
    const pacdora = readFileSync('resources/js/fixtures/dielines/cake-box-with-handle-11208301-150x150x151-white-350g-0.5mm-reference.dxf', 'utf8');
    const sheet = generateDieline(drawingForMaterial(fresh, 'white-350g'));
    const result = compareDielineDxf(pacdora, dielineToDxf(sheet), .02);
    if (process.env.CAKE_HANDLE_11208301_DXF) writeFileSync(process.env.CAKE_HANDLE_11208301_DXF, JSON.stringify(result, null, 2) + '\n');
    const layers = result.layers as Record<string, Layer>;
    for (const layer of ['cut', 'crease', 'bleed'] as const) expect(layers[layer].status, layer + ' ' + JSON.stringify(layers[layer])).toBe('sampled match');
});
