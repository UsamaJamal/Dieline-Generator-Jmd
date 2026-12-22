import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { clampThickness, thicknessRange, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { signedArea } from './geometry';
import { resolveFlaps } from './flaps';
import { generateDieline, newBoxParams } from './index';
import { divider310260Stock } from './styles/divider310260Profile';
import { editorDxf, maxGap, sampleSvg } from './editorSvgReference';
import profiles from './reference/inserts-dividers-310260-stocks.json';

const slug = 'inserts-dividers';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);
const originalE = dielineToDxf(generateDieline(drawingForMaterial(fresh, 'corrugated-e')));
const proofs: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

it('310260 covers every enabled grade and leaves the original E-flute drawing unchanged', () => {
    expect(grades).toHaveLength(21);
    expect(grades.some(g => g.value === 'kraft-120g')).toBe(false);
    expect(pickerMaterialGroups(seed).flatMap(g => g.items).some(g => g.value === 'kraft-120g' && !g.disabled)).toBe(true);
    expect([...Object.keys(profiles), 'corrugated-e'].sort()).toEqual(grades.map(g => g.value).sort());
    expect(catalogueMeasurement({ ...seed, length: 53 }, slug)).toBeUndefined();
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    const file = readFileSync('resources/js/fixtures/dielines/inserts-dividers-310260-52x52x150-corrugated-e-reference.dxf', 'utf8');
    const control = compareDielineDxf(file, originalE, .02);
    for (const layer of Object.values(control.layers) as Layer[]) {
        expect(layer.status).toBe('sampled match');
        expect(Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm)).toBeLessThan(.001);
    }
});

it.each(Object.entries(profiles))('310260 compares %s on the selected material and exported DXF', { timeout: 45_000 }, (stock, row) => {
    const grade = grades.find(g => g.value === stock)!;
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: 'corrugated-e', source: { kind: 'parametric', params: fresh } });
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
    expect(isManufactureTemplate(source.params, stock)).toBe(true);
    const params = drawingForMaterial(source.params, material);
    expect(divider310260Stock(params)).toBeDefined();
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([52, 52, 150, row.t]);
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(5);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    expect(row.scores).toHaveLength(16);
    expect(row.faces).toHaveLength(13);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    const cuts = sampleSvg(row.cut), bleed = sampleSvg(row.bleed);
    // The editor splits the end-band tabs into eight small rectangles.
    // Check its planar regions against actual knife and score segments.
    const segments = [sheet.cutPath, ...sheet.creasePaths].flatMap(sampleSvg).flatMap(({ points, closed }) =>
        points.slice(0, closed ? points.length : -1).map((a, i) => [a, points[(i + 1) % points.length]]));
    let totalArea = 0;
    for (const face of row.faces) {
        const ring = sampleSvg(face)[0].points;
        totalArea += Math.abs(signedArea(ring));
        for (const [i, a] of ring.entries()) {
            const b = ring[(i + 1) % ring.length];
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            expect(Math.min(...segments.map(line => maxGap([mid], line)))).toBeLessThan(.001);
        }
    }
    expect(totalArea).toBeCloseTo(Math.abs(signedArea(cuts[0].points)), 4);
    expect(cuts.map(c => c.closed)).toEqual([true, false, false, false, false]);
    const profile = divider310260Stock(params)!;
    expect(resolveFlaps(params)).toMatchObject({ glue: 18, glueAngle: 15, lockTab: profile.lock, lock: profile.lock, lockOffset: 15 });
    for (const slit of cuts.slice(1)) {
        const [start, end] = slit.points;
        expect(start.y).toBe(end.y);
        expect(Math.abs(end.x - start.x)).toBeCloseTo(2 * profile.lock, 5);
    }
    expect(bleed).toHaveLength(1);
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

    const saved = { ...params, measuredPaperPreset: undefined, measuredEditorStock: undefined };
    expect(divider310260Stock(saved)).toBeUndefined();
    expect(generateDieline(saved)).toEqual(generateDieline({ ...seed, thickness: t }));
    for (const patch of [{ thickness: t + .01 }, { width: 55 }, { flapSizes: { bleed: 6 } }]) {
        expect(divider310260Stock({ ...params, ...patch })).toBeUndefined();
        expect(dielineToDxf(generateDieline({ ...params, ...patch }))).toEqual(dielineToDxf(generateDieline({ ...saved, ...patch })));
    }
    store.setMaterial('corrugated-e', 1.5);
    const restored = useEditorStore.getState().design;
    if (restored.source.kind !== 'parametric') throw new Error('Expected restored drawing');
    expect(dielineToDxf(generateDieline(drawingForMaterial(restored.source.params, restored.material)))).toBe(originalE);
    proofs['310260/' + slug + '/' + stock] = {
        input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'divider310260Stocks.test.ts', maxErrorMm,
    };
});

afterAll(() => {
    const file = process.env.DIVIDER310260_STOCK_REPORT;
    if (file) writeFileSync(file, JSON.stringify(proofs, null, 2) + '\n');
});
