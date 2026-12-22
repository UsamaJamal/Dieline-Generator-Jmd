import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { clashesAt, foldClashes, rubbing, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { area, generateDieline, newBoxParams, bounds, resolveFlaps } from './index';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { flapFields } from './flaps';
import profiles from './reference/easy-flip-top-152210-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const report: Record<string, unknown> = {};
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'easy-flip-top-box';
const seed = snapshot.products[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const faceIds = ['strip-left', 'strip-right', 'inner-left', 'inner-right', 'top-left', 'top-right', 'side-left',
    'side-right', 'base', 'hook-left-front', 'hook-left-back', 'hook-right-front', 'hook-right-back', 'flap-left-front',
    'flap-left-back', 'flap-right-front', 'flap-right-back', 'end-front', 'end-back', 'spine-left', 'spine-right'];

it('keeps saved 152210 designs and unsupported inputs on the existing geometry', { timeout: 60_000 }, () => {
    expect(catalogueMeasurement(seed, 'another-template')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, options: { window: true } }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, 'white-350g')).toEqual(seed);
    const selected = drawingForMaterial(fresh, 'white-350g');
    for (const other of [
        { ...selected, measuredPaperPreset: undefined },
        { ...selected, length: 102 },
        { ...selected, thickness: .51 },
        { ...selected, flapSizes: { standard: true, wingNotch: 8 } },
        { ...selected, measuredEditorStock: 'unknown' },
        { ...selected, options: { window: true } },
    ]) {
        const before = generateDieline({ ...other, measuredEditorStock: undefined });
        const after = generateDieline(other);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.creasePaths).toEqual(before.creasePaths);
        expect(after.bleedPath).toEqual(before.bleedPath);
    }
});

it('compares the 5 mm white 350 g option with the archived native DXF', { timeout: 60_000 }, () => {
    const params = drawingForMaterial(fresh, 'white-350g');
    const sheet = generateDieline({ ...params, flapSizes: { standard: true, bleed: 5 } });
    const name = 'easy-flip-top-152210-100.6x150.6x101.1-white-350g-0.5mm-reference.dxf';
    const source = readFileSync('resources/js/fixtures/dielines/' + name, 'utf8');
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const layer of ['cut', 'crease', 'bleed']) expect(result.layers[layer].status).toBe('sampled match');
});

it('keeps the measured cut and hinges when only bleed is edited', { timeout: 60_000 }, () => {
    const params = drawingForMaterial(fresh, 'white-350g');
    const base = generateDieline(params);
    expect(base.bleed).toBe(3);
    for (const bleed of [0, 4]) {
        const edited = generateDieline({ ...params, flapSizes: { standard: true, bleed } });
        expect(edited.bleed).toBe(bleed);
        expect(edited.dxfBleed).toBe(bleed > 0);
        expect(edited.bleedPath).not.toBe(base.bleedPath);
        expect(Boolean(edited.bleedPath)).toBe(bleed > 0);
        expect(edited.cutPath).toBe(base.cutPath);
        expect(edited.creasePaths).toEqual(base.creasePaths);
    }
});

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);

it('covers each selectable easy flip top stock exactly once', () => {
    expect(choices.map(item => item.value).sort()).toEqual(Object.keys(profiles).sort());
});

it('updates both panel placements and DXF on material changes within one design', { timeout: 60_000 }, () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = (['white-210g', 'corrugated-f', 'corrugated-e', 'white-210g'] as const).map(stock => {
        const row = profiles[stock];
        store.setMaterial(stock, row.t);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        const p = drawingForMaterial(source.params, material);
        const sheet = generateDieline(p);
        const tip = sheet.panels.find(q => q.id === 'strip-left')!;
        const pose = foldShape(sheet.panels, 1).place(tip.id, tip.polygon[0]).point;
        expect(p.measuredEditorStock).toBe(stock);
        expect(sheet.bleed).toBe(row.bleedMm);
        return { cut: sheet.cutPath, pose, count: sheet.panels.length };
    });
    expect(states[0].cut).not.toBe(states[1].cut);
    expect(states[0].pose.distanceTo(states[1].pose)).toBeGreaterThan(1);
    expect(states.map(q => q.count)).toEqual([19, 21, 21, 19]);
    expect(states[1].cut).not.toBe(states[2].cut);
    expect(states[3]).toEqual(states[0]);
});

for (const [stock, row] of Object.entries(profiles)) {
    it('152210 Manufacture ' + stock + ' exports the measured cut, scores and margin', { timeout: 150_000 }, () => {
        const choice = choices.find(item => item.value === stock)!;
        const thickness = catalogueCaliper(fresh, stock, choice.thicknessMm)
            ?? clampThickness(fresh.thickness, thicknessRange(fresh, stock), stock);
        expect(thickness).toBe(row.t);
        const store = useEditorStore.getState();
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
        store.setMaterial(stock, thickness);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Easy flip top must stay parametric');
        const params = drawingForMaterial(source.params, material);
        expect(params.thickness).toBe(row.t);
        expect(resolveFlaps(params)).toMatchObject({
            bleed: row.bleedMm, wingRadius: 3.2, tabRadius: 2,
            notchWidth: Math.max(2, 1.2 * row.t),
        });
        expect(flapFields(params).bleed.value).toBe(row.bleedMm);
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 100.6, 150.6, 101.1, stock]);
        const sheet = generateDieline(params);
        const bleed = row.bleedMm;
        expect(sheet.bleed).toBe(bleed);
        const count = row.t > 1 ? 21 : 19;
        expect(sheet.panels).toHaveLength(count);
        expect(sheet.panels.filter(p => p.hinge)).toHaveLength(count - 1);
        const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
        const cuts = sampleSvg(row.cut);
        expect(cuts.map(p => p.closed)).toEqual([true]);
        expect(row.faces).toHaveLength(count);
        for (const [i, face] of row.faces.entries()) {
            const id = faceIds[i];
            const source = sampleSvg(face)[0].points;
            const generated = panel(id).polygon;
            if (row.t < .345 && (id === 'inner-left' || id === 'inner-right')) {
                // The square joint path retraces the overhang along the strip
                // hinge, leaving a zero-area spike outside the inner panel.
                expect(area(generated)).toBeCloseTo(area(source), 5);
                expect(bounds([generated]).width).toBeCloseTo(bounds([source]).width, 6);
                expect(maxGap(generated, source), id).toBeLessThan(.02);
            } else {
                expect(Math.max(maxGap(source, generated), maxGap(generated, source)), id).toBeLessThan(.02);
            }
        }
        expect(row.scores).toHaveLength(count - 1);
        expect(sheet.creasePaths).toHaveLength(count - 1);
        const tree = buildFoldTree(sheet.panels);
        expect(tree).toHaveLength(1);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(tree, fraction);
            expect(matrices.size).toBe(count);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        const options = rubbing(params);
        expect(summariseClashes(foldClashes(sheet.panels, .01, options))).toEqual([]);
        expect(summariseClashes(clashesAt(sheet.panels, 1, { planeTol: options.planeTol }))).toEqual([]);
        const folded = foldShape(sheet.panels, 1);
        for (const id of ['top-left', 'top-right']) {
            const y = panel(id).polygon.map(q => folded.place(id, q).point.y);
            expect(Math.min(...y)).toBeCloseTo(params.depth, 3);
            expect(Math.max(...y)).toBeCloseTo(params.depth, 3);
        }
        const ref = editorDxf(cuts, row.scores, sampleSvg(row.bleed), bleed);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        for (const size of [result.candidateOverallMm, sheet.overallSize, result.referenceOverallMm]) {
            expect(size.width).toBeCloseTo(row.w, 2);
            expect(size.height).toBeCloseTo(row.h, 2);
        }
        report['152210/' + slug + '/' + stock] = {
            input: [100.6, 150.6, 101.1, row.t], mode: 'Manufacture', bleed,
            source: 'editor-svg', test: 'easy152210Editor.test.ts', maxErrorMm,
        };
    });
}
afterAll(() => {
    if (process.env.EASY_REPORT) writeFileSync(process.env.EASY_REPORT, JSON.stringify(report, null, 2) + '\n');
});
