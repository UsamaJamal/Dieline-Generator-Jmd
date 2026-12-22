import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { carryDetails } from '@/components/editor/carryMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { bounds, generateDieline, newBoxParams } from './carry-handle-v3';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import grades from './reference/carry-121082-editor-grades.json';
import { carry121082Profile } from './styles/carry121082Editor';

const slug = 'carry-handle-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(g => !g.disabled);
const proofs: Record<string, unknown> = {};
const ids = ['base', 'back', 'front', 'top-back', 'top-front', 'handle-back', 'handle-front', 'left', 'right',
    'left-flap', 'right-flap', 'back-ear-left', 'back-ear-right', 'front-ear-left', 'front-ear-right', 'back-grip-upper'];

it('121082 limits the measured stock drawings to the captured calipers and controls', () => {
    expect([...Object.keys(grades), 'corrugated-e'].sort()).toEqual(choices.map(c => c.value).sort());
    for (const [stock, row] of Object.entries(grades)) {
        const p = drawingForMaterial({ ...fresh, thickness: row.t }, stock);
        expect(carry121082Profile(p)?.sample).toBe(row);
        for (const variant of [
            { ...p, measuredPaperPreset: undefined }, { ...p, thickness: row.t + .01 }, { ...p, length: 204 },
            { ...p, options: { window: true } }, { ...p, flapSizes: { standard: true as const, gableSD: 95 } },
        ]) expect(carry121082Profile(variant)).toBeUndefined();
    }
});

it('121082 keeps independent bleed controls and manual calipers on custom paper', () => {
    const stock = 'white-custom';
    const p = drawingForMaterial({ ...fresh, thickness: .5 }, stock);
    const sheet = generateDieline(p);
    const noBleed = generateDieline({ ...p, flapSizes: { standard: true, gableBleed: 0 } });
    expect(noBleed.cutPath).toBe(sheet.cutPath);
    expect(noBleed.creasePaths).toEqual(sheet.creasePaths);
    expect(noBleed.bleedPath).toBe('');
    expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
    const manual = { ...p, thickness: .49 };
    expect(generateDieline(manual)).toEqual(generateDieline({ ...manual, measuredPaperPreset: undefined }));
});

it('121082 starts custom stock at the captured thickness after a stock switch', () => {
    for (const [stock, row] of Object.entries(grades)) {
        if (!stock.endsWith('-custom')) continue;
        const previous = { ...fresh, thickness: .33 };
        expect(catalogueCaliper(previous, stock)).toBe(row.t);
    }
});

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

for (const [stock, row] of Object.entries(grades)) {
    it('121082 Manufacture ' + stock + ' exports the measured cuts, scores and bleed', { timeout: 60_000 }, () => {
        const choice = choices.find(c => c.value === stock)!;
        const t = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(t).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
        const p = drawingForMaterial(source.params, material);
        expect(material).toBe(stock);
        expect(p.carryStock).toBe(stock);
        expect(p.construction).toBe('folding');
        expect(isManufactureTemplate(p, stock)).toBe(true);
        const input = [p.length, p.width, p.depth, p.thickness];
        expect(input).toEqual([203, 150, 52, row.t]);
        const sheet = generateDieline(p);
        expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        const details = carryDetails(p).flatMap(d => [d, ...(d.children ?? [])]);
        const detail = (key: string) => details.find(d => d.key === key)?.value;
        expect(detail('gableBleed')).toBe(row.bleedMm);
        const base = bounds([sampleSvg(row.faces[0])[0].points]);
        const roof = bounds([sampleSvg(row.faces[3])[0].points]);
        expect(detail('gableAngle')).toBeCloseTo(roof.minX - base.minX, 2);
        expect(detail('gableMR')).toBeCloseTo(Number(row.faces[1].match(/A([\d.]+),/)![1]), 2);
        expect(sheet.creasePaths).toHaveLength(17);
        expect(row.scores).toHaveLength(17);
        expect(sheet.panels).toHaveLength(ids.length);
        expect(row.faces).toHaveLength(ids.length);
        const cuts = sampleSvg(row.cut);
        expect(cuts.map(c => c.closed)).toEqual([true, false, false, true, true, true, true]);
        for (const [i, id] of ids.entries()) {
            const panel = sheet.panels.find(q => q.id === id)!;
            const ref = sampleSvg(row.faces[i])[0].points;
            expect(Math.max(maxGap(panel.polygon, ref), maxGap(ref, panel.polygon)), id).toBeLessThan(.01);
            if (id.endsWith('-flap')) {
                const opening = panel.holes![0];
                const slot = cuts[id === 'left-flap' ? 3 : 4].points;
                expect(Math.max(maxGap(opening, slot), maxGap(slot, opening)), id).toBeLessThan(.01);
            }
        }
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
        proofs['121082/' + slug + '/' + stock] = {
            mode: 'Manufacture', input, bleed: sheet.bleed, source: 'editor-svg', test: 'carry121082Grades.test.ts', maxErrorMm,
        };
    });
}

afterAll(() => {
    if (process.env.CARRY_GRADE_REPORT) writeFileSync(process.env.CARRY_GRADE_REPORT, JSON.stringify(proofs, null, 2) + '\n');
});
