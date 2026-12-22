import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { gableDetails, gableMarks } from '@/components/editor/gableMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import { bounds, generateDieline, newBoxParams } from './index';
import grades from './reference/gable-112290-editor-grades.json';
import { isGable112290 } from './styles/gable112290Profile';

const slug = 'gable-box';
const seed = earlier[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};

it('112290 limits the measured stock drawings to the recorded Manufacture settings', () => {
    expect([...Object.keys(grades), 'white-350g'].sort()).toEqual(choices.map(c => c.value).sort());
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(isGable112290(p)).toBe(true);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 301 },
            { ...p, options: { ...p.options, window: false } }, { ...p, flapSizes: { glue: 43 } },
        ]) expect(isGable112290(variant)).toBe(false);
    }
});

it('112290 starts custom stock at the measured thickness after a stock switch', () => {
    for (const [stock, row] of Object.entries(grades)) {
        if (!stock.endsWith('-custom')) continue;
        expect(catalogueCaliper({ ...fresh, thickness: .33 }, stock)).toBe(row.t);
    }
});

it('112290 keeps bleed independent of the selected paper and preserves manual calipers', () => {
    const stock = 'white-210g';
    const p = drawingForMaterial({ ...fresh, thickness: .27 }, stock);
    const sheet = generateDieline(p);
    const edited = { ...p, flapSizes: { bleed: 0 } };
    const noBleed = generateDieline(edited);
    expect(noBleed.cutPath).toBe(sheet.cutPath);
    expect(noBleed.creasePaths).toEqual(sheet.creasePaths);
    expect(noBleed.bleedPath).toBe('');
    expect(gableDetails(edited).find(d => d.key === 'gableBleed')?.value).toBe(0);
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
    const manual = drawingForMaterial({ ...fresh, thickness: .49 }, 'white-custom');
    expect(generateDieline(manual)).toEqual(generateDieline({ ...manual, measuredPaperPreset: undefined }));
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(grades)) {
    it('112290 Manufacture ' + stock + ' exports the measured cuts, scores and bleed', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric gable');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(row.stock);
        expect(p.measuredEditorStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([300, 150, 180, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 5);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 5);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        const details = gableDetails(p).flatMap(d => [d, ...(d.children ?? [])]);
        const detail = (key: string) => details.find(d => d.key === key)?.value;
        expect(detail('gableBleed')).toBe(row.bleedMm);
        expect(detail('gableBR')).toBeCloseTo(Number(row.faces[11].match(/A([\d.]+),/)![1]), 5);
        const bottom = sampleSvg(row.faces[11])[0].points;
        const shoulder = bottom.find((q, i) => bottom[i + 1]?.y > q.y + 1)!;
        expect(detail('gableRY')).toBeCloseTo(shoulder.y - row.scores[6][1], 5);
        expect(sheet.creasePaths).toHaveLength(16);
        expect(row.scores).toHaveLength(16);
        expect(row.faces).toHaveLength(15);
        const cuts = sampleSvg(row.cut), paths = sampleSvg(sheet.cutPath);
        expect(paths).toHaveLength(6);
        expect(cuts).toHaveLength(6);
        for (const [i, path] of paths.entries()) {
            expect(path.closed && cuts[i].closed).toBe(true);
            const points = cuts[i].points;
            expect(Math.max(maxGap(points, path.points), maxGap(path.points, points)), 'cut ' + i).toBeLessThan(.02);
        }
        const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
        const window = bounds(panel('front').holes!);
        expect(window.width).toBeCloseTo(240, 7);
        expect(window.height).toBeCloseTo(120, 7);
        for (const [i, id] of ['top-gable-1', 'top-gable-2'].entries()) {
            expect(bounds(panel(id).holes!).width).toBeCloseTo(bounds([cuts[3 + i].points]).width, 5);
            expect(detail('gableHX')).toBeCloseTo(bounds(panel(id).holes!).width, 5);
        }
        const marks = gableMarks(sheet, p, 'outside', 'gableHandle', ['gableHandle']);
        const width = marks.find(m => m.key === 'gableSW')!.line!;
        const height = marks.find(m => m.key === 'gableSD')!.line!;
        expect(width.b.x - width.a.x).toBeCloseTo(100, 5);
        expect(height.b.y - height.a.y).toBeCloseTo(38, 5);
        const reference = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
        const report = compareDielineDxf(reference, dielineToDxf(sheet), .02);
        for (const size of [report.referenceOverallMm, report.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        const layers = report.layers as Record<string, Layer>;
        const maxErrorMm = { cut: 0, crease: 0, bleed: 0 };
        for (const name of ['cut', 'crease', 'bleed'] as const) {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            maxErrorMm[name] = Math.ceil(max * 1e6) / 1e6;
        }
        proofs['112290/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'gable112290Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.GABLE_GRADE_REPORT) writeFileSync(process.env.GABLE_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
