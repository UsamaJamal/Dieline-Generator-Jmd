import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import seeds from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import { generateDieline, newBoxParams } from './index';
import { selfLockDetails, selfLockSubdetails } from '@/components/editor/trayFlapMeasurements';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import drawings from './reference/self-lock-tray-120036-stocks.json';

const slug = 'self-lock-tray';
const seed = seeds[slug] as BoxParams;
const preset = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const fresh = () => withFreshManufactureProduct({ kind: 'parametric', params: preset }, slug, { id: 1, slug }, true);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(preset).flatMap(g => g.items).filter(item => !item.disabled);

const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('120036 covers each enabled stock with measured layers', () => {
    expect(grades).toHaveLength(20);
    expect(grades.some(g => g.value === 'corrugated-a')).toBe(false);
    expect(Object.keys(drawings).sort()).toEqual(grades.map(g => g.value).sort());
});

it.each(Object.entries(drawings))('120036 compares %s against its selected drawing and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'white-350g', source: fresh() });
    if (stock === 'corrugated-custom') store.setMaterial('corrugated-b', 3);
    else if (stock.startsWith('corrugated-')) store.setMaterial('white-300g', .42);
    const before = useEditorStore.getState().design.source;
    if (before.kind !== 'parametric') throw new Error('Expected a parametric tray');
    const t = catalogueCaliper(before.params, stock, grade.thicknessMm)
        ?? clampThickness(before.params.thickness, thicknessRange(before.params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric tray');
    expect(material).toBe(stock);
    expect(source.params.thickness).toBe(t);
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([200, 150, 50, row.t]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(sheet.safePath).toBeTruthy();
    expect(sheet.flatPanels).toHaveLength(21);
    const base = sheet.flatPanels!.find(panel => panel.id === 'base')!;
    expect(base.holes?.length ?? 0).toBe(row.cut.includes('A') ? 8 : 0);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    expect(cuts).toHaveLength(13);
    expect(cuts.filter(p => p.closed)).toHaveLength(row.cut.includes('A') ? 9 : 1);
    const details = selfLockDetails(params);
    expect(details.slice(0, 2).map(d => d.value)).toEqual([2, 2]);
    const opening = cuts[5].points.map(p => p.y);
    const depth = Math.max(...opening) - Math.min(...opening);
    expect(selfLockSubdetails(params).trayLongLocks?.[0].value).toBeCloseTo(depth, 2);
    expect(sheet.panels).toEqual(generateDieline({ ...params, measuredPaperPreset: undefined }).panels);
    const ref = editorDxf(cuts, row.scores, bleed, row.bleedMm);
    const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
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
    for (const patch of [{ measuredPaperPreset: undefined }, { thickness: t + .01 }, { width: 211 }, { flapSizes: { bleed: 6 } }]) {
        const changed = { ...params, ...patch };
        expect(isManufactureTemplate(changed, stock)).toBe(false);
        expect(generateDieline(changed)).toEqual(generateDieline({ ...changed, measuredPaperPreset: undefined }));
    }
    store.setMaterial('white-350g', .5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected a parametric tray');
    expect(isManufactureTemplate(restored.source.params, restored.material)).toBe(true);
    proofs['120036/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'selfLock120036Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.SELFLOCK120036_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
