import { readFileSync, writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { perfumeLidDetails, perfumeLidMarks } from '@/components/editor/perfumeLidMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams, DielineResult } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clashesAt, foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, newBoxParams, bounds } from './index';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import profiles from './reference/perfume-box-16001002-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'perfume-box-with-lid';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const faceIds = ['left-top-corner', 'left', 'left-bottom-corner', 'top', 'floor', 'bottom',
    'right-top-corner', 'right', 'right-bottom-corner'];


registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items);

it('covers every enabled 16001002 stock and the custom white range', () => {
    expect(choices.filter(q => !q.disabled).map(q => q.value).sort()).toEqual(Object.keys(profiles).sort());
    expect(choices.find(q => q.value === 'kraft-120g')?.disabled).toBe(true);
    expect(thicknessRange(fresh, 'white-custom')).toMatchObject({ min: .2, max: .8, fixed: false });
});

it('retains saved, resized and nonstandard perfume boxes on the original geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'lid-base-box')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, length: 245 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'corrugated-e')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'corrugated-e');
    for (const other of [
        { ...selected, measuredPaperPreset: undefined },
        { ...selected, length: 245 },
        { ...selected, thickness: 1.6 },
        { ...selected, flapSizes: { standard: true, bleed: 4 } },
        { ...selected, measuredEditorStock: 'unknown' },
    ]) {
        const sheet = generateDieline(other);
        expect(sheet.previewTemplate).toBeUndefined();
        expect(sheet.partPaths).toBeUndefined();
        expect(sheet).toEqual(generateDieline({ ...other, measuredEditorStock: undefined }));
    }
});

function select(stock: string, params = fresh) {
    const store = useEditorStore.getState();
    const option = choices.find(q => q.value === stock)!;
    const t = catalogueCaliper(params, stock, option.thicknessMm)
        ?? clampThickness(params.thickness, thicknessRange(params, stock), stock);
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
    return drawingForMaterial(source.params, material);
}

it('changes the net, hinge locations and folded lid when switching to custom white and back', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    let params = fresh;
    const states = ['corrugated-e', 'white-custom', 'corrugated-e'].map(stock => {
        params = select(stock, params);
        const sheet = generateDieline(params);
        const lid = buildAssembly('lid-base', sheet, 1, params.thickness).find(p => p.key === 'lid')!;
        const box = foldedBounds(lid.result.panels, lid.fold, lid.orientation);
        return [params.thickness, sheet.cutPath, sheet.creasePaths, sheet.bleedPath, box.max.x - box.min.x];
    });
    expect(states[1][0]).toBe(.5);
    for (let i = 0; i < states[0].length; i++) expect(states[0][i]).not.toEqual(states[1][i]);
    expect(states[0]).toEqual(states[2]);
});

function verifyDxf(reference: string, sheet: DielineResult) {
    const result = compareDielineDxf(reference, dielineToDxf(sheet), .02);
    const layers = result.layers as Record<string, Layer>;
    for (const size of [result.candidateOverallMm, result.referenceOverallMm]) {
        expect(size.width).toBeCloseTo(sheet.overallSize.width, 2);
        expect(size.height).toBeCloseTo(sheet.overallSize.height, 2);
    }
    return Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const error = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(error * 1e6) / 1e6];
    }));
}

it('compares the 1.5 mm E-flute sheet against the 16001002 native DXF', { timeout: 60_000 }, () => {
    const sheet = generateDieline(drawingForMaterial(fresh, 'corrugated-e'));
    const file = 'resources/js/fixtures/dielines/perfume-box-with-lid-16001002-240x200x60-e-flute-1.5mm-reference.dxf';
    const errors = verifyDxf(readFileSync(file, 'utf8'), sheet);
    expect(errors.cut).toBeLessThan(.003);
    expect(errors.crease).toBeLessThan(.001);
    expect(errors.bleed).toBeLessThan(.001);
});

function verifyAssembly(sheet: DielineResult, t: number) {
    expect(summariseClashes(foldClashes(sheet.panels, .01))).toEqual([]);
    expect(summariseClashes(clashesAt(sheet.panels, 1))).toEqual([]);
    for (let i = 0; i <= 100; i++) {
        const parts = buildAssembly('lid-base', sheet, i / 100, t);
        const [base, lid] = parts.map(p => foldedBounds(p.result.panels, p.fold, p.orientation).translate(new Vector3(...p.position)));
        expect(Math.min(base.min.y, lid.min.y)).toBeGreaterThan(-.001);
        // Both parts stay within the extent of the flat sheet. Turning about
        // the sheet origin previously sent the lid over 1 m to the right.
        expect(Math.max(-lid.min.x, lid.max.x, base.max.x)).toBeLessThanOrEqual(sheet.overallSize.width / 2 + .001);
        if (i === 0) expect(base.min.x - lid.max.x).toBeCloseTo(15, 3);
        if (i <= 65) expect(lid.max.x).toBeLessThan(base.min.x);
        else if (i < 82) expect(lid.min.y).toBeGreaterThan(base.max.y);
        else {
            expect(lid.min.x).toBeLessThan(base.min.x - t);
            expect(lid.max.x).toBeGreaterThan(base.max.x + t);
            expect(lid.min.z).toBeLessThan(base.min.z - t);
            expect(lid.max.z).toBeGreaterThan(base.max.z + t);
            if (i === 100) expect(lid.max.y - base.max.y).toBeCloseTo(.05, 3);
        }
    }
}

for (const [stock, row] of Object.entries(profiles)) {
    it('16001002 Manufacture ' + stock + ' checks both parts, registration and folding', { timeout: 60_000 }, () => {
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        const params = select(stock);
        expect(params).toMatchObject({ style: 'lid-base', options: { perfumeLid: true }, unit: 'mm',
            length: 240, width: 200, depth: 60, thickness: row.t, measuredEditorStock: stock });
        expect(isManufactureTemplate(params, stock)).toBe(true);
        const sheet = generateDieline(params);
        expect(sheet.previewTemplate).toBe(16001002);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.overallSize).toEqual({ width: row.w, height: row.h });
        expect(sheet.panels).toHaveLength(18);
        expect(sheet.creasePaths).toHaveLength(16);
        const cuts = sampleSvg(row.cut), margins = sampleSvg(row.bleed);
        for (const paths of [cuts, margins]) expect(paths.map(q => q.closed)).toEqual([true, true]);
        const pieces = ['base', 'lid'];
        // The editor and the native file add one 0.001 mm marker entirely
        // inside the right tray crease. Pass it to the independent comparator.
        expect(row.scores).toHaveLength(17);
        const [x, y, u, v] = row.scores[16];
        expect([x, y, u]).toEqual(row.scores[4].slice(0, 3));
        expect(v - y).toBeCloseTo(.001, 6);
        expect(row.faces).toHaveLength(18);
        for (const [i, face] of row.faces.entries()) {
            const id = pieces[Math.floor(i / 9)] + '-' + faceIds[i % 9];
            const generated = sheet.panels.find(p => p.id === id)!.polygon;
            const paths = sampleSvg(face).filter(p => p.points.length > 1);
            expect(paths).toHaveLength(1);
            const points = paths[0].points;
            expect(Math.max(maxGap(points, generated), maxGap(generated, points)), id).toBeLessThan(.02);
        }
        const reach = bounds([sampleSvg(row.faces[9])[0].points]).height;
        expect(perfumeLidDetails(params).find(d => d.key === 'gableS1')!.value).toBeCloseTo(reach, 2);
        const stored = { ...params, measuredEditorStock: undefined };
        const mark = perfumeLidMarks(sheet, stored, 'outside', 'gableS1', [])[0];
        expect(Number.parseFloat(mark.text)).toBeCloseTo(reach, 2);
        expect(Math.abs(mark.line!.b.y - mark.line!.a.y)).toBeCloseTo(reach, 2);
        for (const [i, name] of pieces.entries()) {
            const extents = bounds(sheet.panels.filter(p => p.part === name).map(p => p.polygon));
            expect(extents.minX).toBeCloseTo(i === 0 ? 0 : 375, 3);
            expect(extents.minY).toBeCloseTo(i === 0 ? (row.h - 320) / 2 : 0, 3);
            const part = extractPart(sheet, name);
            expect(part.creasePaths).toHaveLength(8);
            const scores = row.scores.filter(([a]) => i === 0 ? a < 375 : a >= 375);
            verifyDxf(editorDxf([cuts[i]], scores, [margins[i]], row.bleedMm), part);
        }
        const maxErrorMm = verifyDxf(editorDxf(cuts, row.scores, margins, row.bleedMm), sheet);
        verifyAssembly(sheet, row.t);
        report['16001002/' + slug + '/' + stock] = {
            input: [240, 200, 60, row.t], mode: 'Manufacture', bleed: row.bleedMm,
            source: 'editor-svg', test: 'perfume16001002Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.PERFUME_REPORT) writeFileSync(process.env.PERFUME_REPORT, JSON.stringify(report, null, 2) + '\n');
});
