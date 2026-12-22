import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, editorCatalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet, measuredMailerProof } from './mailer150010Proof';
import { mailerFlapSpecs } from './mailerFlaps';
import { intersect } from './geometry';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import drawings from './reference/mailer-150010-inner.json';
import lengthE from './reference/mailer-150010-length-e.json';
import customE from './reference/mailer-150010-custom-e.json';
import manufacture from './reference/mailer-150010-manufacture.json';

const slug = 'mailer-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const editorParams = newBoxParams(editorCatalogueMeasurement(seed, slug)!.params);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const faceOrder = [
    'lid', 'lid-dust-left', 'lid-dust-right', 'lid-front', 'lid-front-ear-left', 'lid-front-ear-right',
    'back', 'ear-back-left', 'ear-back-right', 'front', 'ear-front-left', 'ear-front-right',
    'side-left-inner', 'side-right-inner', 'side-left-roll', 'side-right-roll', 'side-left', 'side-right', 'base',
];
const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const proofs: Record<string, unknown> = {};
const knifeProofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('150010 covers every enabled picker grade once', () => {
    expect(grades).toHaveLength(21);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
    expect(Object.keys(manufacture).sort()).toEqual(grades.map(g => g.value).sort());
});

it('150010 keeps all four open paper locks when changing the bleed', { timeout: 45_000 }, () => {
    const params = drawingForMaterial({ ...fresh, thickness: .27 }, 'white-210g');
    const original = generateDieline(params);
    for (const bleed of [0, 6]) {
        const sheet = generateDieline({ ...params, flapSizes: { bleed } });
        expect(sheet.cutPath).toBe(original.cutPath);
        expect(sheet.creasePaths).toEqual(original.creasePaths);
        expect(sheet.bleedPath).not.toBe(original.bleedPath);
        expect(sheet.bleed).toBe(bleed);
        expect(dielineToDxf(sheet).includes('\n8\nBLEED\n')).toBe(bleed > 0);
    }
});

const cases = [
    ...Object.entries(drawings).map(([stock, row]) => ({ stock, row, mode: 'Inner' })),
    ...Object.entries(manufacture).map(([stock, row]) => ({ stock, row, mode: 'Manufacture' })),
];
it.each(cases)('150010 compares $stock in $mode on the selected material and exported DXF', { timeout: 45_000 }, ({ stock, row, mode }) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    const byKnife = mode === 'Manufacture';
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: byKnife ? editorParams : fresh } });
    // The custom selector must reset the previous B flute to 1.5 mm.
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(byKnife);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual(byKnife ? [315, 202, 62, row.t] : [300, 200, 60, row.t]);

    const resultSheet = generateDieline(params);
    const editor = measuredMailerEditorSheet(freshEditorProductSource(source.params, slug, slug), material, resultSheet);
    const sheet = editor?.sheet ?? resultSheet;
    expect(sheet).toBe(resultSheet);
    expect(Object.fromEntries(Object.entries(mailerFlapSpecs(params)).map(([k, spec]) => [k, spec.value]))).toMatchObject(row.details);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    if (byKnife) {
        expect(sheet.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
        if (editor) expect(editor.mode).toBe('manufacture');
        for (const side of ['outside', 'inside'] as const) {
            const labels = pickBasicDimensions(sheet, side, source.params);
            expect(labels.map(d => d.valueMm)).toEqual([315, 202, 62]);
            expect(labels[1].x1).toBeCloseTo(row.w / 2 + (side === 'outside' ? 1 : -1) * 315 / 4, 4);
            expect(labels[2].y1).toBeCloseTo(row.scores[2][1], 4);
        }
    }
    if (byKnife && stock === 'white-210g') {
        expect(sheet.overallSize.width).toBeCloseTo(566, 4);
        expect(sheet.overallSize.height).toBeCloseTo(589.77, 4);
        const legacy = generateDieline({ ...params, mailer150010Manufacture: undefined });
        expect(legacy.overallSize.width).toBeCloseTo(581.02, 2);
        expect(legacy.overallSize.height).toBeCloseTo(592.42, 2);
    }
    const rim = row.faces.length === 19;
    expect(row.scores).toHaveLength(rim ? 22 : 20);
    expect(row.faces).toHaveLength(rim ? 19 : 17);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toHaveLength(row.faces.length);
    const names = rim ? faceOrder : [...faceOrder.slice(0, 14), 'base', 'side-left', 'side-right'];
    for (const [i, face] of row.faces.entries()) {
        const id = names[i];
        const panel = sheet.panels.find(p => p.id === id)!;
        const polygon = panel.holes ? intersect([panel.polygon, ...panel.holes], [panel.polygon])[0] : panel.polygon;
        const original = sampleSvg(face)[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(5);
    expect(sheet.panels.find(p => p.id === 'base')!.holes ?? []).toHaveLength(rim ? 4 : 0);
    expect(bleed).toHaveLength(1);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
    expect(result.unsupportedReference).toEqual([]);
    expect(result.unsupportedCandidate).toEqual([]);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(row.w, 2);
        expect(size.height).toBeCloseTo(row.h, 2);
    }
    const layers = result.layers as Record<string, Layer>;
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(max * 1e6) / 1e6];
    }));

    const report = byKnife ? knifeProofs : proofs;
    report['150010/' + slug + '/' + stock] = {
        input, mode, bleed: row.bleedMm, source: 'editor-svg', test: 'mailer150010Stocks.test.ts', maxErrorMm,
    };
});

it('150010 limits the White 210g Manufacture profile to matching size, stock and tooling', () => {
    const white = { ...fresh, length: 315, width: 202, depth: 62, thickness: .27 };
    const measured = generateDieline(drawingForMaterial(white, 'white-210g'));
    const noBleed = generateDieline(drawingForMaterial({ ...white, flapSizes: { bleed: 0 } }, 'white-210g'));
    expect(noBleed.cutPath).toBe(measured.cutPath);
    expect(noBleed.bleedPath).toBe('');
    expect(isManufactureTemplate(white, 'white-custom')).toBe(false);
    for (const change of [{ length: 316 }, { thickness: .28 }, { flapSizes: { mailerCorner: 52 } },
        { mailer150010Manufacture: undefined }, { measuredPaperPreset: undefined }]) {
        const other = { ...white, ...change };
        expect(isManufactureTemplate(other, 'white-210g')).toBe(false);
        expect(generateDieline(drawingForMaterial(other, 'white-210g')).cutPath).not.toBe(measured.cutPath);
    }
});

it('150010 keeps the legacy White-only preset and the two B-flute size modes distinct', () => {
    const stock = 'corrugated-b';
    const params = { ...editorParams, thickness: 3 };
    const legacy = { ...params, mailer150010Manufacture: true as const };
    expect(isManufactureTemplate(legacy, stock)).toBe(false);
    expect(isManufactureTemplate({ ...legacy, thickness: .27 }, 'white-210g')).toBe(true);
    expect(generateDieline(drawingForMaterial(legacy, stock)).overallSize).toEqual({ width: 629, height: 610 });

    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: stock, source: freshEditorProductSource(params, slug, slug) });
    for (const mode of ['manufacture', 'inside', 'manufacture'] as const) {
        const input = measuredMailerEditorInputs(useEditorStore.getState().design.source, stock, mode);
        expect(input).toMatchObject({ length: 315, width: 202, depth: 62 });
        store.updateParams(input!);
        const { source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric mailer');
        const ordinary = generateDieline(drawingForMaterial(source.params, stock));
        const shown = measuredMailerEditorSheet(source, stock, ordinary);
        expect(shown?.mode).toBe(mode);
        expect(shown?.sheet.overallSize).toEqual(mode === 'inside' ? { width: 629, height: 610 } : { width: 585, height: 590 });
        expect(!!measuredMailerProof(source, stock)).toBe(mode === 'inside');
    }
});

it('preserves unmarked designs, altered sizes and stock round trips', { timeout: 45_000 }, () => {
    expect(catalogueMeasurement({ ...seed, length: 315 }, slug)).toBeUndefined();
    expect(catalogueMeasurement(seed, 'mailer-other')).toBeUndefined();
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
    const t = .27;
    store.setMaterial('white-210g', t);
    const params = drawingForMaterial({ ...fresh, thickness: t }, 'white-210g');
    const saved = { ...params, measuredPaperPreset: undefined };
    expect(generateDieline(saved).dxfBleed).toBeFalsy();
    for (const patch of [{ thickness: t + .01 }, { width: 175 }, { flapSizes: { mailerCorner: 52 } }]) {
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
});

it('keeps custom 150010 edits in Manufacture mode on the actual base, arrows and DXF', { timeout: 45_000 }, () => {
    const store = useEditorStore.getState();
    const material = 'corrugated-e';
    store.loadDesign({ ...store.design, material, source: freshEditorProductSource(editorParams, slug, slug) });
    for (const reference of [lengthE, ...customE]) {
        const [length, width, depth] = reference.knife;
        const current = useEditorStore.getState().design.source;
        if (current.kind !== 'parametric') throw new Error('Expected a parametric Mailer');
        for (const axis of ['length', 'width', 'depth'] as const) {
            const value = { length, width, depth }[axis];
            if (current.params[axis] !== value) store.updateParams({ [axis]: value });
        }
        const { source } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric Mailer');
        expect(source.params.thickness).toBe(reference.t);
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        const sheet = generateDieline(drawingForMaterial(source.params, material));
        expect(sheet.sizes?.knife).toEqual({ length, width, depth });
        expect(sheet.overallSize).toEqual({ width: reference.w, height: reference.h });
        for (const side of ['outside', 'inside'] as const) {
            const labels = pickBasicDimensions(sheet, side, source.params);
            expect(labels.map(d => d.valueMm)).toEqual(reference.knife);
            labels.forEach((d, axis) => expect(Math.hypot(d.x2 - d.x1, d.y2 - d.y1)).toBeCloseTo(reference.knife[axis], 3));
        }
        const ref = editorDxf(sampleSvg(reference.cut), reference.scores, sampleSvg(reference.bleed), reference.bleedMm);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        expect(result.unsupportedReference).toEqual([]);
        expect(result.unsupportedCandidate).toEqual([]);
        const layers = result.layers as Record<string, Layer>;
        for (const layer of ['cut', 'crease', 'bleed']) {
            expect(layers[layer].status, JSON.stringify(layers[layer])).toBe('sampled match');
        }
    }
});

it('uses the entered knife on stock changes, edited flaps and the old Inner preset numbers', { timeout: 60_000 }, () => {
    for (const [stock, row] of Object.entries(manufacture)) {
        const params = { ...editorParams, length: 302, thickness: row.t };
        const sheet = generateDieline(drawingForMaterial(params, stock));
        expect(sheet.sizes?.knife).toEqual({ length: 302, width: 202, depth: 62 });
        expect(sheet.overallSize.width).toBeCloseTo(row.w - 13, 3);
        expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    }
    for (const change of [{ length: 300, width: 200, depth: 60 }, { length: 297.5, width: 180, depth: 50 }, { thickness: 1.7 }, { flapSizes: { mailerCorner: 52 } }]) {
        const params = { ...editorParams, ...change };
        const sheet = generateDieline(drawingForMaterial(params, 'corrugated-e'));
        expect(pickBasicDimensions(sheet, 'outside', params).map(d => d.valueMm)).toEqual([params.length, params.width, params.depth]);
    }
    const previous = { ...fresh, length: 302, width: 202, depth: 62 };
    expect(generateDieline(drawingForMaterial(previous, 'corrugated-e')).sizes?.knife)
        .toEqual({ length: 317.15, width: 204.025, depth: 64.025 });
});

afterAll(() => {
    const file = process.env.MAILER_STOCKS_150010_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
    const knifeFile = process.env.MAILER_MANUFACTURE_150010_REPORT;
    if (knifeFile) writeFileSync(knifeFile, JSON.stringify(knifeProofs, null, 2) + '\n');
});
